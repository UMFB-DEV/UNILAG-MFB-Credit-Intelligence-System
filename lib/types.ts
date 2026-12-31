export type Role =
  | "Credit Officer"
  | "Risk"
  | "Branch User"
  | "Management"
  | "Administrator";

export interface SessionUser {
  username: string;
  role: string;
}

export interface Customer {
  id: number;
  customer_ref: string;
  full_name: string;
  account_number: string | null;
  branch: string | null;
  segment: string;
  phone: string | null;
  email: string | null;
  employment_type: string | null;
  employer_or_business: string | null;
  months_employed: number;
  monthly_net_income: number;
  monthly_expenses: number;
  existing_monthly_debt: number;
  previous_loans: number;
  repaid_loans: number;
  late_payments: number;
  max_days_past_due: number;
  restructured_loans: number;
  written_off_loans: number;
  bureau_status: string | null;
  bureau_adverse: number;
  account_age_months: number;
  avg_monthly_savings: number;
  documentation_verified: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: number;
  customer_id: number;
  txn_date: string;
  description: string | null;
  amount: number;
  direction: string;
  category: string;
  is_internal_transfer: number;
  source_file: string | null;
  created_at: string;
}

export type TransactionInput = Pick<
  Transaction,
  "txn_date" | "description" | "amount" | "direction" | "category" | "is_internal_transfer"
>;

export interface BehaviourMetrics {
  monthly_inflow: number;
  monthly_outflow: number;
  avg_daily_balance: number;
  data_quality: string;
  loan_proceeds_excluded?: number;
  reversal_count?: number;
}

export type ScoreComponents = Record<string, number>;

export interface AssessmentResult {
  customer: Customer;
  tscore: number;
  bscore: number;
  combined: number;
  band: string;
  tc: ScoreComponents;
  bc: ScoreComponents;
  metrics: BehaviourMetrics;
  disposable: number;
  proposed: number;
  remaining: number;
  period: number;
  tx_count: number;
  assessmentDate: string;
}

export interface AssessmentHistoryRow {
  id: number;
  assessment_date: string;
  customer_ref: string;
  full_name: string;
  traditional_score: number;
  behavioural_score: number;
  combined_score: number;
  risk_band: string;
  data_quality: string;
  assessed_by: string;
}

export interface AuditLogRow {
  id: number;
  username: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}
