"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ROLES } from "@/lib/options";
import type { AuditLogRow } from "@/lib/types";

const AUDIT_COLUMNS: DataTableColumn<AuditLogRow>[] = [
  { key: "id", header: "id", align: "right" },
  { key: "username", header: "username" },
  { key: "action", header: "action" },
  { key: "entity_type", header: "entity_type" },
  { key: "entity_id", header: "entity_id" },
  { key: "details", header: "details" },
  { key: "created_at", header: "created_at" },
];

interface AdminPanelProps {
  auditLogs: AuditLogRow[];
}

export function AdminPanel({ auditLogs }: AdminPanelProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const username = String(data.get("username") ?? "");
    const password = String(data.get("password") ?? "");
    const role = String(data.get("role") ?? "Credit Officer");

    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, role }),
      });
      const result = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setError(result.error ?? "Could not create the user.");
        return;
      }
      setSuccess(
        result.message ??
          "User created. Communicate credentials securely and require a password change in the production identity system.",
      );
      formRef.current?.reset();
      router.refresh();
    } catch {
      setError("Could not create the user.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h3 className="subheader">Create user</h3>
      <form
        ref={formRef}
        className="admin-form"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="new-username">
              New username
            </label>
            <input
              id="new-username"
              name="username"
              type="text"
              className="input"
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="new-password">
              Temporary password
            </label>
            <input
              id="new-password"
              name="password"
              type="password"
              className="input"
              autoComplete="new-password"
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="new-role">
              Role
            </label>
            <div className="select-wrap">
              <select
                id="new-role"
                name="role"
                className="input select"
                defaultValue={ROLES[0]}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <div className="form-actions form-actions-top">
          <button type="submit" className="btn btn-secondary" disabled={saving}>
            {saving ? (
              <>
                <span className="spinner" aria-hidden="true" /> Creating...
              </>
            ) : (
              "Create user"
            )}
          </button>
        </div>
        {error ? <Alert type="error">{error}</Alert> : null}
        {success ? <Alert type="success">{success}</Alert> : null}
      </form>

      <h3 className="subheader">Audit log</h3>
      <DataTable
        columns={AUDIT_COLUMNS}
        rows={auditLogs}
        maxHeight="30rem"
        emptyMessage="No audit events recorded yet."
      />
    </>
  );
}
