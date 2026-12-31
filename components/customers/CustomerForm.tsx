"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { BUREAU_STATUSES, EMPLOYMENT_TYPES, SEGMENTS } from "@/lib/options";

export function CustomerForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    const customerRef = String(data.get("customer_ref") ?? "").trim();
    const fullName = String(data.get("full_name") ?? "").trim();
    const previousLoans = Number(data.get("previous_loans") || 0);
    const repaidLoans = Number(data.get("repaid_loans") || 0);

    setError(null);
    setSuccess(null);

    if (!customerRef || !fullName) {
      setError("Customer reference and full name are required.");
      return;
    }
    if (repaidLoans > previousLoans) {
      setError("Loans repaid cannot exceed previous loans.");
      return;
    }

    const payload: Record<string, unknown> = {
      customer_ref: customerRef,
      full_name: fullName,
      documentation_verified: data.get("documentation_verified") === "on",
    };
    for (const [key, value] of data.entries()) {
      if (key === "documentation_verified") {
        continue;
      }
      payload[key] = typeof value === "string" ? value : "";
    }

    setSaving(true);
    try {
      const response = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setError(result.error ?? "Could not register the customer.");
        return;
      }
      setSuccess(result.message ?? "Customer registered.");
      formRef.current?.reset();
      router.refresh();
    } catch {
      setError("Could not register the customer.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="expander" open>
      <summary>Register a customer</summary>
      <div className="expander-body">
        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="customer_ref">
                Customer reference *
              </label>
              <input
                id="customer_ref"
                name="customer_ref"
                type="text"
                className="input"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="full_name">
                Full name *
              </label>
              <input
                id="full_name"
                name="full_name"
                type="text"
                className="input"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="account_number">
                Account number
              </label>
              <input
                id="account_number"
                name="account_number"
                type="text"
                className="input"
                autoComplete="off"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="branch">
                Branch
              </label>
              <input
                id="branch"
                name="branch"
                type="text"
                className="input"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="segment">
                Customer segment
              </label>
              <div className="select-wrap">
                <select
                  id="segment"
                  name="segment"
                  className="input select"
                  defaultValue={SEGMENTS[0]}
                >
                  {SEGMENTS.map((segment) => (
                    <option key={segment} value={segment}>
                      {segment}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="phone">
                Phone
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                className="input"
                autoComplete="off"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="employment_type">
                Employment type
              </label>
              <div className="select-wrap">
                <select
                  id="employment_type"
                  name="employment_type"
                  className="input select"
                  defaultValue={EMPLOYMENT_TYPES[0]}
                >
                  {EMPLOYMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="employer_or_business">
                Employer / business
              </label>
              <input
                id="employer_or_business"
                name="employer_or_business"
                type="text"
                className="input"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="months_employed">
                Employment/business duration (months)
              </label>
              <input
                id="months_employed"
                name="months_employed"
                type="number"
                className="input"
                min={0}
                max={600}
                step={1}
                defaultValue={0}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="monthly_net_income">
                Monthly net income (₦)
              </label>
              <input
                id="monthly_net_income"
                name="monthly_net_income"
                type="number"
                className="input"
                min={0}
                step={1000}
                defaultValue={0}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="monthly_expenses">
                Monthly expenses (₦)
              </label>
              <input
                id="monthly_expenses"
                name="monthly_expenses"
                type="number"
                className="input"
                min={0}
                step={1000}
                defaultValue={0}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="existing_monthly_debt">
                Existing monthly debt repayment (₦)
              </label>
              <input
                id="existing_monthly_debt"
                name="existing_monthly_debt"
                type="number"
                className="input"
                min={0}
                step={1000}
                defaultValue={0}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="previous_loans">
                Previous loans
              </label>
              <input
                id="previous_loans"
                name="previous_loans"
                type="number"
                className="input"
                min={0}
                max={1000}
                step={1}
                defaultValue={0}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="repaid_loans">
                Loans repaid
              </label>
              <input
                id="repaid_loans"
                name="repaid_loans"
                type="number"
                className="input"
                min={0}
                max={1000}
                step={1}
                defaultValue={0}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="late_payments">
                Late payment instances
              </label>
              <input
                id="late_payments"
                name="late_payments"
                type="number"
                className="input"
                min={0}
                max={10000}
                step={1}
                defaultValue={0}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="max_days_past_due">
                Maximum days past due
              </label>
              <input
                id="max_days_past_due"
                name="max_days_past_due"
                type="number"
                className="input"
                min={0}
                max={2000}
                step={1}
                defaultValue={0}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="restructured_loans">
                Restructured loans
              </label>
              <input
                id="restructured_loans"
                name="restructured_loans"
                type="number"
                className="input"
                min={0}
                max={1000}
                step={1}
                defaultValue={0}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="written_off_loans">
                Written-off loans
              </label>
              <input
                id="written_off_loans"
                name="written_off_loans"
                type="number"
                className="input"
                min={0}
                max={1000}
                step={1}
                defaultValue={0}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="bureau_status">
                Bureau status
              </label>
              <div className="select-wrap">
                <select
                  id="bureau_status"
                  name="bureau_status"
                  className="input select"
                  defaultValue={BUREAU_STATUSES[0]}
                >
                  {BUREAU_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="account_age_months">
                Account age (months)
              </label>
              <input
                id="account_age_months"
                name="account_age_months"
                type="number"
                className="input"
                min={0}
                max={600}
                step={1}
                defaultValue={0}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="avg_monthly_savings">
                Average monthly savings (₦)
              </label>
              <input
                id="avg_monthly_savings"
                name="avg_monthly_savings"
                type="number"
                className="input"
                min={0}
                step={500}
                defaultValue={0}
              />
            </div>
          </div>

          <div className="form-stack form-stack-top">
            <label className="checkbox-row" htmlFor="documentation_verified">
              <input
                id="documentation_verified"
                name="documentation_verified"
                type="checkbox"
                className="checkbox"
              />
              <span>Identity and supporting documents verified</span>
            </label>
            <div className="field">
              <label className="field-label" htmlFor="notes">
                Credit officer notes
              </label>
              <textarea
                id="notes"
                name="notes"
                className="input textarea"
                rows={3}
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-secondary" disabled={saving}>
                {saving ? (
                  <>
                    <span className="spinner" aria-hidden="true" /> Saving...
                  </>
                ) : (
                  "Save customer"
                )}
              </button>
            </div>
            {error ? <Alert type="error">{error}</Alert> : null}
            {success ? <Alert type="success">{success}</Alert> : null}
          </div>
        </form>
      </div>
    </details>
  );
}
