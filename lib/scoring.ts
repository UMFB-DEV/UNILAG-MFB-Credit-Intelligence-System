import type {
  BehaviourMetrics,
  Customer,
  ScoreComponents,
  Transaction,
  TransactionInput,
} from "./types";

export const TRAD_WEIGHTS: Record<string, number> = {
  repayment_history: 250,
  repayment_capacity: 200,
  indebtedness: 150,
  employment_stability: 100,
  savings_relationship: 100,
  bureau: 100,
  relationship: 50,
  documentation: 50,
};

export const BEH_WEIGHTS: Record<string, number> = {
  income_consistency: 200,
  cashflow_stability: 150,
  balance_behaviour: 100,
  savings_behaviour: 100,
  spending_behaviour: 100,
  transaction_patterns: 100,
  obligations: 100,
  account_stability: 50,
  financial_discipline: 50,
  transaction_risk: 50,
};

function num(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function int(value: unknown): number {
  return Math.trunc(num(value));
}

export function clamp(value: number, lo = 0, hi = 1): number {
  return Math.max(lo, Math.min(hi, Number(value)));
}

export function pyRound(value: number, digits = 0): number {
  const factor = 10 ** digits;
  const scaled = value * factor;
  if (!Number.isFinite(scaled)) {
    return scaled;
  }
  const sign = scaled < 0 ? -1 : 1;
  const abs = Math.abs(scaled);
  const floor = Math.floor(abs);
  const diff = abs - floor;
  let rounded: number;
  if (Math.abs(diff - 0.5) < 1e-9) {
    rounded = floor % 2 === 0 ? floor : floor + 1;
  } else {
    rounded = Math.round(abs);
  }
  return (sign * rounded) / factor;
}

export interface TraditionalResult {
  score: number;
  components: ScoreComponents;
  disposable: number;
}

export function traditionalScore(customer: Customer): TraditionalResult {
  const prev = int(customer.previous_loans);
  const repaid = int(customer.repaid_loans);
  const late = int(customer.late_payments);
  const maxDpd = int(customer.max_days_past_due);
  const written = int(customer.written_off_loans);
  const restructured = int(customer.restructured_loans);

  let repayment: number;
  if (prev === 0) {
    repayment = 0.65;
  } else {
    repayment = clamp(
      repaid / Math.max(prev, 1) -
        Math.min(late / Math.max(prev * 3, 1), 0.35) -
        written * 0.2 -
        restructured * 0.08,
    );
    if (maxDpd > 90) {
      repayment *= 0.45;
    } else if (maxDpd > 30) {
      repayment *= 0.7;
    }
  }

  const income = Math.max(num(customer.monthly_net_income), 0);
  const expenses = Math.max(num(customer.monthly_expenses), 0);
  const debt = Math.max(num(customer.existing_monthly_debt), 0);
  const disposable = income - expenses - debt;
  const capacity =
    income <= 0 ? 0.15 : clamp(disposable / income / 0.5);
  const dti =
    income <= 0 && debt === 0 ? 1.0 : income <= 0 ? 2.0 : debt / income;
  const indebtedness = dti < 0.6 ? clamp((0.6 - dti) / 0.6) : 0.0;
  const months = int(customer.months_employed);
  const employment =
    customer.employment_type !== "Self-employed"
      ? clamp(months / 36)
      : clamp(months / 48);
  const savings =
    income > 0
      ? clamp(num(customer.avg_monthly_savings) / Math.max(income * 0.2, 1))
      : 0.2;
  const bureau =
    customer.bureau_status === "Not checked"
      ? 0.65
      : int(customer.bureau_adverse)
        ? 0.15
        : 0.95;
  const relationship = clamp(int(customer.account_age_months) / 36);
  const documentation = int(customer.documentation_verified) ? 1.0 : 0.25;

  const components: ScoreComponents = {
    repayment_history: repayment,
    repayment_capacity: capacity,
    indebtedness,
    employment_stability: employment,
    savings_relationship: savings,
    bureau,
    relationship,
    documentation,
  };

  let rawScore = 0;
  for (const key of Object.keys(components)) {
    rawScore += components[key] * TRAD_WEIGHTS[key];
  }

  return {
    score: pyRound(rawScore),
    components,
    disposable: pyRound(disposable, 2),
  };
}

const CATEGORY_KEYWORDS: Array<[string, string[]]> = [
  ["salary", ["salary", "payroll", "wages"]],
  ["business_income", ["sales", "merchant", "settlement", "turnover"]],
  ["loan_proceeds", ["loan disbursement", "loan credit", "facility disbursement"]],
  ["internal_transfer", ["own account", "self transfer", "transfer to own", "transfer from own"]],
  ["loan_repayment", ["loan repayment", "loan recovery", "instalment", "installment"]],
  ["rent", ["rent", "accommodation"]],
  ["education", ["school fees", "tuition"]],
  ["utilities", ["electricity", "water bill", "utility"]],
  ["transport", ["transport", "uber", "bolt"]],
  ["food", ["food", "restaurant", "grocery"]],
  ["airtime_data", ["airtime", "data purchase"]],
  ["pos_purchase", ["pos purchase", "pos payment"]],
  ["cash_withdrawal", ["atm withdrawal", "cash withdrawal"]],
];

export function classifyDescription(description: unknown): {
  category: string;
  isInternalTransfer: boolean;
} {
  const text = String(description ?? "").toLowerCase();
  let category = "other";
  for (const [name, words] of CATEGORY_KEYWORDS) {
    if (words.some((word) => text.includes(word))) {
      category = name;
      break;
    }
  }
  return { category, isInternalTransfer: category === "internal_transfer" };
}

export function classifyTransactions<T extends TransactionInput>(
  transactions: T[],
): Array<T & { category: string; is_internal_transfer: number }> {
  return transactions.map((transaction) => {
    const { category, isInternalTransfer } = classifyDescription(
      transaction.description,
    );
    return {
      ...transaction,
      category,
      is_internal_transfer: isInternalTransfer ? 1 : 0,
    };
  });
}

function parseTxnDate(value: unknown): Date | null {
  const text = String(value ?? "").trim().slice(0, 10);
  if (!text) {
    return null;
  }
  const date = new Date(`${text}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthlySeries(credits: Array<{ date: Date; amount: number }>): number[] {
  if (credits.length === 0) {
    return [];
  }
  const totals = new Map<string, number>();
  let minKey = monthKey(credits[0].date);
  let maxKey = minKey;
  for (const credit of credits) {
    const key = monthKey(credit.date);
    totals.set(key, (totals.get(key) ?? 0) + credit.amount);
    if (key < minKey) minKey = key;
    if (key > maxKey) maxKey = key;
  }
  const [minYear, minMonth] = minKey.split("-").map(Number);
  const [maxYear, maxMonth] = maxKey.split("-").map(Number);
  const series: number[] = [];
  let year = minYear;
  let month = minMonth;
  while (year < maxYear || (year === maxYear && month <= maxMonth)) {
    const key = `${year}-${String(month).padStart(2, "0")}`;
    series.push(totals.get(key) ?? 0);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return series;
}

function populationStd(values: number[], mean: number): number {
  if (values.length === 0) {
    return 0;
  }
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export interface BehaviouralResult {
  score: number;
  components: ScoreComponents;
  metrics: BehaviourMetrics;
}

export function behaviouralScore(
  transactions: Transaction[],
  customer: Customer,
  periodDays = 180,
): BehaviouralResult {
  const emptyMetrics: BehaviourMetrics = {
    monthly_inflow: 0,
    monthly_outflow: 0,
    avg_daily_balance: 0,
    data_quality: "No statement data",
  };

  if (transactions.length === 0) {
    return { score: 0, components: {}, metrics: emptyMetrics };
  }

  const x = transactions
    .map((row) => ({
      ...row,
      date: parseTxnDate(row.txn_date),
      amount: Math.abs(num(row.amount)),
      direction: String(row.direction ?? "").toLowerCase(),
      internal: Boolean(row.is_internal_transfer),
      category: String(row.category ?? ""),
      description: String(row.description ?? ""),
    }))
    .filter((row): row is typeof row & { date: Date } => row.date !== null);

  const usable = x.filter((row) => !row.internal);
  const credits = usable.filter(
    (row) => row.direction === "credit" && row.category !== "loan_proceeds",
  );
  const debits = usable.filter((row) => row.direction === "debit");

  const months = Math.max(periodDays / 30.4375, 1);
  const monthlyIn = credits.reduce((sum, row) => sum + row.amount, 0) / months;
  const monthlyOut = debits.reduce((sum, row) => sum + row.amount, 0) / months;
  const net = monthlyIn - monthlyOut;

  const monthly = monthlySeries(
    credits.map((row) => ({ date: row.date, amount: row.amount })),
  );
  const monthlyMean =
    monthly.length > 0
      ? monthly.reduce((sum, value) => sum + value, 0) / monthly.length
      : 0;

  let incomeConsistency: number;
  if (monthly.length >= 2 && monthlyMean > 0) {
    const cv = populationStd(monthly, monthlyMean) / monthlyMean;
    incomeConsistency = clamp(1 - cv / 1.0);
  } else {
    incomeConsistency = 0.45;
  }

  const cashStability =
    monthlyIn > 0 ? clamp((net / Math.max(monthlyIn, 1) + 0.25) / 0.75) : 0.1;

  const avgBalance = num(customer.avg_monthly_savings);
  const balanceScore =
    monthlyIn > 0 ? clamp(avgBalance / Math.max(monthlyIn * 0.25, 1)) : 0.2;
  const savingsRatio = avgBalance / Math.max(monthlyIn, 1);
  const savingsScore = clamp(savingsRatio / 0.2);
  const outRatio = monthlyOut / Math.max(monthlyIn, 1);
  const spendingScore = clamp((1.25 - outRatio) / 1.0);
  const activeDays = new Set(usable.map((row) => dayKey(row.date))).size;
  const txnFrequency = clamp(activeDays / Math.max(periodDays * 0.45, 1));
  const debt = num(customer.existing_monthly_debt);
  const obligations = clamp((0.6 - debt / Math.max(monthlyIn, 1)) / 0.6);
  const accountAge = clamp(int(customer.account_age_months) / 36);
  const discipline = clamp(savingsScore * 0.5 + incomeConsistency * 0.5);

  const loanCredits = x
    .filter((row) => row.category === "loan_proceeds")
    .reduce((sum, row) => sum + row.amount, 0);
  const reversals = x.filter((row) =>
    row.description.toLowerCase().includes("reversal"),
  ).length;
  let spikes = 0;
  if (monthly.length >= 3 && monthlyMean > 0) {
    spikes = monthly.filter((value) => value > monthlyMean * 2.5).length;
  }
  const riskScore = clamp(
    1 - Math.min(0.25 * reversals + 0.15 * spikes, 1),
  );

  const components: ScoreComponents = {
    income_consistency: incomeConsistency,
    cashflow_stability: cashStability,
    balance_behaviour: balanceScore,
    savings_behaviour: savingsScore,
    spending_behaviour: spendingScore,
    transaction_patterns: txnFrequency,
    obligations,
    account_stability: accountAge,
    financial_discipline: discipline,
    transaction_risk: riskScore,
  };

  let rawScore = 0;
  for (const key of Object.keys(components)) {
    rawScore += components[key] * BEH_WEIGHTS[key];
  }

  const quality =
    x.length >= 30 && new Set(x.map((row) => dayKey(row.date))).size >= 30
      ? "Good"
      : "Limited";

  return {
    score: pyRound(rawScore),
    components,
    metrics: {
      monthly_inflow: pyRound(monthlyIn, 2),
      monthly_outflow: pyRound(monthlyOut, 2),
      avg_daily_balance: pyRound(avgBalance, 2),
      data_quality: quality,
      loan_proceeds_excluded: pyRound(loanCredits, 2),
      reversal_count: reversals,
    },
  };
}

export function riskBand(score: number): string {
  if (score >= 850) return "Very low risk";
  if (score >= 750) return "Low risk";
  if (score >= 650) return "Moderate risk";
  if (score >= 550) return "High risk";
  return "Very high risk";
}

export function titleCase(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
