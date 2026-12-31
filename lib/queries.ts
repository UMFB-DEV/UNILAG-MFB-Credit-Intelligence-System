import { getPrisma } from "./db";
import type {
  AssessmentHistoryRow,
  AuditLogRow,
  Customer,
  Transaction,
} from "./types";

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function cutoffDate(days: number): Date {
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - days);
  return new Date(`${localDateString(cutoff)}T00:00:00.000Z`);
}

function toCustomer(row: {
  id: number;
  customerRef: string;
  fullName: string;
  accountNumber: string | null;
  branch: string | null;
  segment: string;
  phone: string | null;
  email: string | null;
  employmentType: string | null;
  employerOrBusiness: string | null;
  monthsEmployed: number;
  monthlyNetIncome: unknown;
  monthlyExpenses: unknown;
  existingMonthlyDebt: unknown;
  previousLoans: number;
  repaidLoans: number;
  latePayments: number;
  maxDaysPastDue: number;
  restructuredLoans: number;
  writtenOffLoans: number;
  bureauStatus: string | null;
  bureauAdverse: boolean;
  accountAgeMonths: number;
  avgMonthlySavings: unknown;
  documentationVerified: boolean;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}): Customer {
  return {
    id: row.id,
    customer_ref: row.customerRef,
    full_name: row.fullName,
    account_number: row.accountNumber,
    branch: row.branch,
    segment: row.segment,
    phone: row.phone,
    email: row.email,
    employment_type: row.employmentType,
    employer_or_business: row.employerOrBusiness,
    months_employed: row.monthsEmployed,
    monthly_net_income: Number(row.monthlyNetIncome),
    monthly_expenses: Number(row.monthlyExpenses),
    existing_monthly_debt: Number(row.existingMonthlyDebt),
    previous_loans: row.previousLoans,
    repaid_loans: row.repaidLoans,
    late_payments: row.latePayments,
    max_days_past_due: row.maxDaysPastDue,
    restructured_loans: row.restructuredLoans,
    written_off_loans: row.writtenOffLoans,
    bureau_status: row.bureauStatus,
    bureau_adverse: row.bureauAdverse ? 1 : 0,
    account_age_months: row.accountAgeMonths,
    avg_monthly_savings: Number(row.avgMonthlySavings),
    documentation_verified: row.documentationVerified ? 1 : 0,
    notes: row.notes,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

function toTransaction(row: {
  id: number;
  customerId: number;
  txnDate: Date;
  description: string | null;
  amount: unknown;
  direction: string;
  category: string;
  isInternalTransfer: boolean;
  sourceFile: string | null;
  createdAt: Date;
}): Transaction {
  return {
    id: row.id,
    customer_id: row.customerId,
    txn_date: isoDate(row.txnDate),
    description: row.description,
    amount: Number(row.amount),
    direction: row.direction,
    category: row.category,
    is_internal_transfer: row.isInternalTransfer ? 1 : 0,
    source_file: row.sourceFile,
    created_at: row.createdAt.toISOString(),
  };
}

export async function listCustomers(): Promise<Customer[]> {
  const rows = await getPrisma().customer.findMany({
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
  });
  return rows.map(toCustomer);
}

export async function getCustomer(id: number): Promise<Customer | undefined> {
  const row = await getPrisma().customer.findUnique({ where: { id } });
  return row ? toCustomer(row) : undefined;
}

export async function getTransactions(
  customerId: number,
  days = 180,
): Promise<Transaction[]> {
  const rows = await getPrisma().transaction.findMany({
    where: {
      customerId,
      txnDate: { gte: cutoffDate(days) },
    },
    orderBy: [{ txnDate: "asc" }, { id: "asc" }],
  });
  return rows.map(toTransaction);
}

export async function countTransactions(
  customerId: number,
  days = 180,
): Promise<number> {
  return getPrisma().transaction.count({
    where: {
      customerId,
      txnDate: { gte: cutoffDate(days) },
    },
  });
}

export interface DashboardStats {
  customers: number;
  assessments: number;
  highRisk: number;
  averageScore: number | null;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const prisma = getPrisma();
  const [customers, assessments, highRisk, averageRow] = await Promise.all([
    prisma.customer.count(),
    prisma.assessment.count(),
    prisma.assessment.count({
      where: { riskBand: { in: ["High risk", "Very high risk"] } },
    }),
    prisma.assessment.aggregate({ _avg: { combinedScore: true } }),
  ]);
  const average = averageRow._avg.combinedScore;
  return {
    customers,
    assessments,
    highRisk,
    averageScore: average === null ? null : Number(average),
  };
}

export interface DashboardAssessmentRow {
  assessment_date: string;
  customer_ref: string;
  full_name: string;
  combined_score: number;
  risk_band: string;
  assessed_by: string;
}

export async function getLatestAssessments(
  limit = 15,
): Promise<DashboardAssessmentRow[]> {
  const rows = await getPrisma().assessment.findMany({
    orderBy: { id: "desc" },
    take: limit,
    select: {
      assessmentDate: true,
      combinedScore: true,
      riskBand: true,
      assessedBy: true,
      customer: { select: { customerRef: true, fullName: true } },
    },
  });
  return rows.map((row) => ({
    assessment_date: row.assessmentDate.toISOString(),
    customer_ref: row.customer.customerRef,
    full_name: row.customer.fullName,
    combined_score: Number(row.combinedScore),
    risk_band: row.riskBand,
    assessed_by: row.assessedBy,
  }));
}

export async function getAssessmentHistory(): Promise<AssessmentHistoryRow[]> {
  const rows = await getPrisma().assessment.findMany({
    orderBy: { id: "desc" },
    select: {
      id: true,
      assessmentDate: true,
      traditionalScore: true,
      behaviouralScore: true,
      combinedScore: true,
      riskBand: true,
      dataQuality: true,
      assessedBy: true,
      customer: { select: { customerRef: true, fullName: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    assessment_date: row.assessmentDate.toISOString(),
    customer_ref: row.customer.customerRef,
    full_name: row.customer.fullName,
    traditional_score: Number(row.traditionalScore),
    behavioural_score: Number(row.behaviouralScore),
    combined_score: Number(row.combinedScore),
    risk_band: row.riskBand,
    data_quality: row.dataQuality ?? "",
    assessed_by: row.assessedBy,
  }));
}

export async function getAuditLogs(limit = 300): Promise<AuditLogRow[]> {
  const rows = await getPrisma().auditLog.findMany({
    orderBy: { id: "desc" },
    take: limit,
  });
  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    action: row.action,
    entity_type: row.entityType,
    entity_id: row.entityId,
    details: row.details,
    created_at: row.createdAt.toISOString(),
  }));
}
