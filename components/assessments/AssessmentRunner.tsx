"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { CsvDownloadButton } from "@/components/ui/CsvDownloadButton";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Metric } from "@/components/ui/Metric";
import type { CsvValue } from "@/lib/csv";
import { formatNaira, formatOneDecimal } from "@/lib/format";
import { PERIOD_OPTIONS } from "@/lib/options";
import { BEH_WEIGHTS, titleCase, TRAD_WEIGHTS } from "@/lib/scoring";
import type { AssessmentResult } from "@/lib/types";

export interface AssessmentCustomerOption {
  id: number;
  customer_ref: string;
  full_name: string;
}

interface ComponentRow {
  parameter: string;
  score: number;
  weight: number;
}

const COMPONENT_COLUMNS: DataTableColumn<ComponentRow>[] = [
  { key: "parameter", header: "Parameter" },
  {
    key: "score",
    header: "Score",
    align: "right",
    render: (row) => formatOneDecimal(row.score),
  },
  { key: "weight", header: "Weight", align: "right" },
];

const SUMMARY_HEADERS = [
  "Customer reference",
  "Customer",
  "Assessment date",
  "Traditional score",
  "Behavioural score",
  "Combined score",
  "Risk band",
  "Monthly disposable income",
  "Proposed instalment",
  "Remaining disposable",
  "Transactions analysed",
  "Model version",
];

function componentRows(
  components: Record<string, number>,
  weights: Record<string, number>,
): ComponentRow[] {
  return Object.entries(components).map(([key, value]) => ({
    parameter: titleCase(key),
    score: value * 100,
    weight: weights[key],
  }));
}

interface AssessmentRunnerProps {
  customers: AssessmentCustomerOption[];
}

export function AssessmentRunner({ customers }: AssessmentRunnerProps) {
  const [customerId, setCustomerId] = useState<number>(customers[0].id);
  const [period, setPeriod] = useState<number>(180);
  const [proposedInput, setProposedInput] = useState("0");
  const [countData, setCountData] = useState<{
    key: string;
    count: number;
  } | null>(null);
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const countKey = `${customerId}:${period}`;

  useEffect(() => {
    let active = true;
    const targetKey = `${customerId}:${period}`;
    fetch(
      `/api/customers/${customerId}/transactions?days=${period}&countOnly=1`,
      { cache: "no-store" },
    )
      .then(async (response) => {
        if (!response.ok) {
          return { count: 0 };
        }
        return (await response.json()) as { count?: number };
      })
      .then((data) => {
        if (active) {
          setCountData({ key: targetKey, count: data.count ?? 0 });
        }
      })
      .catch(() => {
        if (active) {
          setCountData({ key: targetKey, count: 0 });
        }
      });
    return () => {
      active = false;
    };
  }, [customerId, period]);

  const countReady = countData?.key === countKey;

  async function handleCalculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const proposed = Number(proposedInput === "" ? 0 : proposedInput);
    if (!Number.isFinite(proposed) || proposed < 0) {
      setError("Proposed monthly loan instalment must be zero or greater.");
      return;
    }
    setRunning(true);
    try {
      const response = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          periodDays: period,
          proposedInstallment: proposed,
        }),
      });
      const data = (await response.json()) as {
        result?: AssessmentResult;
        error?: string;
      };
      if (!response.ok || !data.result) {
        setError(data.error ?? "Could not calculate the credit score.");
        return;
      }
      setResult(data.result);
    } catch {
      setError("Could not calculate the credit score.");
    } finally {
      setRunning(false);
    }
  }

  const visibleResult = result && result.customer.id === customerId ? result : null;

  return (
    <>
      <form onSubmit={handleCalculate} noValidate>
        <div className="form-grid assessment-form-grid">
          <div className="field">
            <label className="field-label" htmlFor="assessment-customer">
              Customer
            </label>
            <div className="select-wrap">
              <select
                id="assessment-customer"
                className="input select"
                value={customerId}
                onChange={(event) => setCustomerId(Number(event.target.value))}
              >
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.customer_ref} — {customer.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="assessment-period">
              Statement analysis period (days)
            </label>
            <div className="select-wrap">
              <select
                id="assessment-period"
                className="input select"
                value={period}
                onChange={(event) => setPeriod(Number(event.target.value))}
              >
                {PERIOD_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="proposed-installment">
              Proposed monthly loan instalment (₦)
            </label>
            <input
              id="proposed-installment"
              className="input"
              type="number"
              min={0}
              step={1000}
              value={proposedInput}
              onChange={(event) => setProposedInput(event.target.value)}
            />
          </div>
        </div>

        <p className="caption">
          {countReady
            ? `${countData?.count ?? 0} transactions available in the selected period.`
            : "Checking available transactions..."}
        </p>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={running}>
            {running ? (
              <>
                <span className="spinner" aria-hidden="true" /> Calculating...
              </>
            ) : (
              "Calculate credit score"
            )}
          </button>
        </div>
        {error ? <Alert type="error">{error}</Alert> : null}
      </form>

      {visibleResult ? (
        <AssessmentResultSection result={visibleResult} />
      ) : null}
    </>
  );
}

function AssessmentResultSection({ result }: { result: AssessmentResult }) {
  const traditionalRows = componentRows(result.tc, TRAD_WEIGHTS);
  const behaviouralRows = componentRows(result.bc, BEH_WEIGHTS);
  const summaryRow: CsvValue[] = [
    result.customer.customer_ref,
    result.customer.full_name,
    result.assessmentDate,
    result.tscore,
    result.bscore,
    result.combined,
    result.band,
    result.disposable,
    result.proposed,
    result.remaining,
    result.tx_count,
    "MVP-0.1",
  ];

  return (
    <>
      <hr className="divider" />
      <h3 className="subheader">Assessment result</h3>

      <div className="metric-grid metric-grid-3">
        <Metric label="Traditional score" value={`${result.tscore}/1,000`} />
        <Metric label="Behavioural score" value={`${result.bscore}/1,000`} />
        <Metric
          label="Combined score"
          value={`${result.combined}/1,000`}
          note={result.band}
        />
      </div>

      <div
        className="progress"
        role="progressbar"
        aria-label="Combined score"
        aria-valuemin={0}
        aria-valuemax={1000}
        aria-valuenow={result.combined}
      >
        <div
          className="progress-bar"
          style={{
            width: `${Math.min(100, Math.max(0, (result.combined / 1000) * 100))}%`,
          }}
        />
      </div>

      <p className="body-text">
        <strong>Risk band:</strong> {result.band}
      </p>
      <p className="body-text">
        <strong>Monthly disposable income:</strong>{" "}
        {formatNaira(result.disposable)}
      </p>
      <p className="body-text">
        <strong>Remaining after proposed instalment:</strong>{" "}
        {formatNaira(result.remaining)}
      </p>

      <h3 className="subheader">Traditional scoring components</h3>
      <DataTable columns={COMPONENT_COLUMNS} rows={traditionalRows} />

      <h3 className="subheader">Behavioural scoring components</h3>
      <DataTable
        columns={COMPONENT_COLUMNS}
        rows={behaviouralRows}
        emptyMessage="No behavioural components (no statement data)."
      />

      <h3 className="subheader">Cash flow indicators</h3>
      <pre className="json-block">{JSON.stringify(result.metrics, null, 2)}</pre>

      <CsvDownloadButton
        label="Download assessment summary (CSV)"
        filename={`${result.customer.customer_ref}_credit_assessment.csv`}
        headers={SUMMARY_HEADERS}
        rows={[summaryRow]}
      />

      <Alert type="warning">
        MVP control: verify data, review adverse indicators and obtain authorised
        human approval. The score is not an automated lending decision.
      </Alert>
    </>
  );
}
