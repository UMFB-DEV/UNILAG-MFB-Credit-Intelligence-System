export const SEGMENTS = [
  "Salary earner",
  "Trader",
  "Microbusiness",
  "Student",
  "Self-employed",
  "Other",
] as const;

export const EMPLOYMENT_TYPES = [
  "Salaried",
  "Self-employed",
  "Business owner",
  "Student",
  "Other",
] as const;

export const BUREAU_STATUSES = [
  "Not checked",
  "Checked – no adverse record",
  "Checked – adverse record",
] as const;

export const ROLES = [
  "Credit Officer",
  "Risk",
  "Branch User",
  "Management",
  "Administrator",
] as const;

export const PERIOD_OPTIONS = [90, 180, 365] as const;

export function canAccessAdministration(role: string): boolean {
  return role === "Administrator" || role === "Risk";
}
