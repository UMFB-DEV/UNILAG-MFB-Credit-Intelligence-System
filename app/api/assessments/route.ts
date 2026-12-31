import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { audit, getPrisma } from "@/lib/db";
import { PERIOD_OPTIONS } from "@/lib/options";
import { getCustomer, getTransactions } from "@/lib/queries";
import {
  behaviouralScore,
  pyRound,
  riskBand,
  traditionalScore,
} from "@/lib/scoring";
import type { AssessmentResult } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const customerId = Number(body.customerId);
  const customer = Number.isInteger(customerId)
    ? await getCustomer(customerId)
    : undefined;
  if (!customer) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const periodCandidate = Number(body.periodDays ?? 180);
  const periodDays = PERIOD_OPTIONS.includes(
    periodCandidate as (typeof PERIOD_OPTIONS)[number],
  )
    ? periodCandidate
    : 180;

  const proposedCandidate = Number(body.proposedInstallment ?? 0);
  if (!Number.isFinite(proposedCandidate) || proposedCandidate < 0) {
    return NextResponse.json(
      { error: "Proposed monthly loan instalment must be zero or greater." },
      { status: 400 },
    );
  }
  const proposed = proposedCandidate;

  const transactions = await getTransactions(customerId, periodDays);
  const traditional = traditionalScore(customer);
  const behavioural = behaviouralScore(transactions, customer, periodDays);
  const combined =
    transactions.length > 0
      ? pyRound(traditional.score * 0.5 + behavioural.score * 0.5)
      : pyRound(traditional.score * 0.5 + 500 * 0.5);
  const band = riskBand(combined);
  const remaining = pyRound(traditional.disposable - proposed, 2);

  const rationale: string[] = [];
  rationale.push(
    transactions.length === 0
      ? "No statement data: behavioural component set to neutral 500 pending data."
      : `Behavioural analysis used ${transactions.length} transactions; data quality: ${behavioural.metrics.data_quality}.`,
  );
  rationale.push(
    "Credit score is a decision-support indicator and does not replace affordability, policy or human review.",
  );

  const assessmentTimestamp = new Date();
  await getPrisma().assessment.create({
    data: {
      customerId,
      assessmentDate: assessmentTimestamp,
      periodDays,
      traditionalScore: traditional.score,
      behaviouralScore: behavioural.score,
      combinedScore: combined,
      riskBand: band,
      monthlyInflow: behavioural.metrics.monthly_inflow ?? 0,
      monthlyOutflow: behavioural.metrics.monthly_outflow ?? 0,
      avgDailyBalance: behavioural.metrics.avg_daily_balance ?? 0,
      disposableIncome: traditional.disposable,
      proposedInstallment: proposed,
      remainingDisposable: remaining,
      dataQuality: behavioural.metrics.data_quality,
      rationale: rationale.join(" "),
      modelVersion: "MVP-0.1",
      assessedBy: user.username,
    },
  });

  await audit(
    user.username,
    "RUN_ASSESSMENT",
    "customer",
    customerId,
    `score=${combined}; band=${band}`,
  );

  const result: AssessmentResult = {
    customer,
    tscore: traditional.score,
    bscore: behavioural.score,
    combined,
    band,
    tc: traditional.components,
    bc: behavioural.components,
    metrics: behavioural.metrics,
    disposable: traditional.disposable,
    proposed,
    remaining,
    period: periodDays,
    tx_count: transactions.length,
    assessmentDate: assessmentTimestamp.toISOString().slice(0, 10),
  };

  return NextResponse.json({ result }, { status: 201 });
}
