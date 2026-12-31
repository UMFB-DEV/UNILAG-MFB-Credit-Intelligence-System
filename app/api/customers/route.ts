import { NextRequest, NextResponse } from "next/server";
import { audit, getPrisma, isUniqueConstraintError } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { BUREAU_STATUSES, EMPLOYMENT_TYPES, SEGMENTS } from "@/lib/options";
import { listCustomers } from "@/lib/queries";

export const runtime = "nodejs";

function nonNegativeNumber(value: unknown): number | null {
  const parsed = Number(value ?? 0);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

function nonNegativeInteger(value: unknown): number | null {
  const parsed = nonNegativeNumber(value);
  return parsed === null ? null : Math.trunc(parsed);
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  return NextResponse.json({ customers: await listCustomers() });
}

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

  const customerRef = typeof body.customer_ref === "string" ? body.customer_ref.trim() : "";
  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  if (!customerRef || !fullName) {
    return NextResponse.json(
      { error: "Customer reference and full name are required." },
      { status: 400 },
    );
  }

  const numericFields: Array<[string, number | null]> = [
    ["months_employed", nonNegativeInteger(body.months_employed)],
    ["monthly_net_income", nonNegativeNumber(body.monthly_net_income)],
    ["monthly_expenses", nonNegativeNumber(body.monthly_expenses)],
    ["existing_monthly_debt", nonNegativeNumber(body.existing_monthly_debt)],
    ["previous_loans", nonNegativeInteger(body.previous_loans)],
    ["repaid_loans", nonNegativeInteger(body.repaid_loans)],
    ["late_payments", nonNegativeInteger(body.late_payments)],
    ["max_days_past_due", nonNegativeInteger(body.max_days_past_due)],
    ["restructured_loans", nonNegativeInteger(body.restructured_loans)],
    ["written_off_loans", nonNegativeInteger(body.written_off_loans)],
    ["account_age_months", nonNegativeInteger(body.account_age_months)],
    ["avg_monthly_savings", nonNegativeNumber(body.avg_monthly_savings)],
  ];
  const values: Record<string, number> = {};
  for (const [key, value] of numericFields) {
    if (value === null) {
      return NextResponse.json(
        { error: "Please check the numeric fields. Values must be zero or greater." },
        { status: 400 },
      );
    }
    values[key] = value;
  }

  if (values.repaid_loans > values.previous_loans) {
    return NextResponse.json(
      { error: "Loans repaid cannot exceed previous loans." },
      { status: 400 },
    );
  }

  const segment = SEGMENTS.includes(body.segment as (typeof SEGMENTS)[number])
    ? (body.segment as string)
    : "Other";
  const employmentType = EMPLOYMENT_TYPES.includes(
    body.employment_type as (typeof EMPLOYMENT_TYPES)[number],
  )
    ? (body.employment_type as string)
    : "Other";
  const bureauStatus = BUREAU_STATUSES.includes(
    body.bureau_status as (typeof BUREAU_STATUSES)[number],
  )
    ? (body.bureau_status as string)
    : "Not checked";
  const adverse = bureauStatus === "Checked – adverse record" ? 1 : 0;

  const text = (value: unknown): string =>
    typeof value === "string" ? value : "";
  const now = new Date();

  try {
    const created = await getPrisma().customer.create({
      data: {
        customerRef,
        fullName,
        accountNumber: text(body.account_number),
        branch: text(body.branch),
        segment,
        phone: text(body.phone),
        employmentType,
        employerOrBusiness: text(body.employer_or_business),
        monthsEmployed: values.months_employed,
        monthlyNetIncome: values.monthly_net_income,
        monthlyExpenses: values.monthly_expenses,
        existingMonthlyDebt: values.existing_monthly_debt,
        previousLoans: values.previous_loans,
        repaidLoans: values.repaid_loans,
        latePayments: values.late_payments,
        maxDaysPastDue: values.max_days_past_due,
        restructuredLoans: values.restructured_loans,
        writtenOffLoans: values.written_off_loans,
        bureauStatus,
        bureauAdverse: adverse === 1,
        accountAgeMonths: values.account_age_months,
        avgMonthlySavings: values.avg_monthly_savings,
        documentationVerified: Boolean(body.documentation_verified),
        notes: text(body.notes),
        createdAt: now,
        updatedAt: now,
      },
      select: { id: true },
    });
    const id = created.id;
    await audit(user.username, "CREATE_CUSTOMER", "customer", id, customerRef);
    return NextResponse.json(
      { id, message: "Customer registered." },
      { status: 201 },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: "Customer reference already exists." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Could not register the customer." },
      { status: 500 },
    );
  }
}
