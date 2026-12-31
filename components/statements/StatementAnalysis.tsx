"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { CsvDownloadButton } from "@/components/ui/CsvDownloadButton";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { FileUploader } from "@/components/ui/FileUploader";
import type { CsvValue } from "@/lib/csv";
import type { Transaction } from "@/lib/types";

export interface CustomerOption {
  id: number;
  customer_ref: string;
  full_name: string;
}

type MappingMode = "amount" | "debit_credit";

interface Mapping {
  mode: MappingMode;
  dateCol: string;
  descriptionCol: string;
  amountCol: string;
  directionCol: string;
  debitCol: string;
  creditCol: string;
}

interface PreviewResponse {
  columns: string[];
  preview: Record<string, string | number>[];
  suggestedMapping?: Mapping;
}

const NO_DIRECTION = "—";

const EMPTY_MAPPING: Mapping = {
  mode: "amount",
  dateCol: "",
  descriptionCol: "",
  amountCol: "",
  directionCol: NO_DIRECTION,
  debitCol: "",
  creditCol: "",
};

const TX_HEADERS = [
  "id",
  "customer_id",
  "txn_date",
  "description",
  "amount",
  "direction",
  "category",
  "is_internal_transfer",
  "source_file",
  "created_at",
];

const TX_COLUMNS: DataTableColumn<Transaction>[] = [
  { key: "txn_date", header: "txn_date" },
  { key: "description", header: "description" },
  { key: "amount", header: "amount", align: "right" },
  { key: "direction", header: "direction" },
  { key: "category", header: "category" },
  { key: "is_internal_transfer", header: "is_internal_transfer", align: "right" },
];

function normalizedColumn(column: string): string {
  return column.trim().toLowerCase().replace(/\s+/g, " ");
}

function findExactColumn(columns: string[], candidates: string[]): string {
  const normalized = columns.map(normalizedColumn);
  for (const candidate of candidates) {
    const index = normalized.indexOf(candidate);
    if (index >= 0) {
      return columns[index];
    }
  }
  return "";
}

function guessDateAndDescription(columns: string[]): {
  dateCol: string;
  descriptionCol: string;
} {
  const lower = columns.map(normalizedColumn);
  const dateCol =
    findExactColumn(columns, [
      "transaction date",
      "value date",
      "posting date",
      "txn date",
      "date",
    ]) ||
    columns[0] ||
    "";
  const descriptionCol =
    findExactColumn(columns, [
      "narration",
      "description",
      "particulars",
      "details",
      "remarks",
    ]) ||
    columns[
      lower.findIndex(
        (column) => column.includes("desc") || column.includes("narr"),
      )
    ] ||
    columns[0] ||
    "";
  return { dateCol, descriptionCol };
}

function guessSplitColumns(
  columns: string[],
): { debitCol: string; creditCol: string } | null {
  const debitCol = findExactColumn(columns, [
    "debit",
    "debit amount",
    "withdrawal",
    "withdrawals",
  ]);
  const creditCol = findExactColumn(columns, [
    "credit",
    "credit amount",
    "deposit",
    "deposits",
  ]);
  if (debitCol && creditCol && debitCol !== creditCol) {
    return { debitCol, creditCol };
  }
  return null;
}

function guessAmountAndDirection(columns: string[]): {
  amountCol: string;
  directionCol: string;
} {
  const lower = columns.map(normalizedColumn);
  const amountCol =
    columns[lower.findIndex((column) => column.includes("amount"))] ?? "";
  const directionIndex = lower.findIndex((column) =>
    ["direction", "type", "dr/cr"].includes(column),
  );
  return {
    amountCol,
    directionCol:
      directionIndex >= 0 ? columns[directionIndex] : NO_DIRECTION,
  };
}

function defaultMapping(columns: string[]): Mapping {
  const { dateCol, descriptionCol } = guessDateAndDescription(columns);
  const split = guessSplitColumns(columns);
  if (split) {
    return {
      mode: "debit_credit",
      dateCol,
      descriptionCol,
      amountCol: "",
      directionCol: NO_DIRECTION,
      ...split,
    };
  }
  const single = guessAmountAndDirection(columns);
  return {
    mode: "amount",
    dateCol,
    descriptionCol,
    ...single,
    debitCol: "",
    creditCol: "",
  };
}

interface StatementAnalysisProps {
  customers: CustomerOption[];
}

export function StatementAnalysis({ customers }: StatementAnalysisProps) {
  const [customerId, setCustomerId] = useState<number>(customers[0].id);
  const [txData, setTxData] = useState<{
    customerId: number;
    rows: Transaction[];
  } | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [mapping, setMapping] = useState<Mapping>(EMPTY_MAPPING);
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const previewRequestId = useRef(0);

  const refreshTransactions = useCallback(async (targetCustomerId: number) => {
    try {
      const response = await fetch(
        `/api/customers/${targetCustomerId}/transactions?days=3650`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as { transactions?: Transaction[] };
      setTxData({
        customerId: targetCustomerId,
        rows: data.transactions ?? [],
      });
    } catch {
      // Leave the previous table hidden; the next selection retries the load.
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/customers/${customerId}/transactions?days=3650`, {
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          return { transactions: [] as Transaction[] };
        }
        return (await response.json()) as { transactions?: Transaction[] };
      })
      .then((data) => {
        if (active) {
          setTxData({
            customerId,
            rows: data.transactions ?? [],
          });
        }
      })
      .catch(() => {
        // Leave the previous table hidden; the next selection retries the load.
      });
    return () => {
      active = false;
    };
  }, [customerId]);

  async function handleFile(selected: File | null) {
    const requestId = (previewRequestId.current += 1);
    setFileError(null);
    setImportError(null);
    setImportMessage(null);
    setPreview(null);
    setMapping(EMPTY_MAPPING);

    if (!selected) {
      setFile(null);
      setPreviewLoading(false);
      return;
    }

    setFile(selected);
    setPreviewLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", selected);
      const response = await fetch("/api/statements/preview", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as PreviewResponse & {
        error?: string;
      };
      if (requestId !== previewRequestId.current) {
        return;
      }
      if (!response.ok) {
        setFileError(data.error ?? "Could not read statement.");
        return;
      }
      const suggested =
        data.suggestedMapping ?? defaultMapping(data.columns);
      setPreview({
        columns: data.columns,
        preview: data.preview,
        suggestedMapping: suggested,
      });
      setMapping(suggested);
    } catch {
      if (requestId === previewRequestId.current) {
        setFileError("Could not read statement.");
      }
    } finally {
      if (requestId === previewRequestId.current) {
        setPreviewLoading(false);
      }
    }
  }

  function handleMappingModeChange(nextMode: MappingMode) {
    setMapping((current) => {
      if (nextMode === current.mode) {
        return current;
      }
      if (nextMode === "debit_credit") {
        const split = preview ? guessSplitColumns(preview.columns) : null;
        return {
          ...current,
          mode: "debit_credit",
          amountCol: "",
          directionCol: NO_DIRECTION,
          debitCol: current.debitCol || split?.debitCol || "",
          creditCol: current.creditCol || split?.creditCol || "",
        };
      }
      const single = preview
        ? guessAmountAndDirection(preview.columns)
        : { amountCol: "", directionCol: NO_DIRECTION };
      return {
        ...current,
        mode: "amount",
        debitCol: "",
        creditCol: "",
        amountCol: current.amountCol || single.amountCol,
        directionCol:
          current.directionCol !== NO_DIRECTION
            ? current.directionCol
            : single.directionCol,
      };
    });
  }

  async function handleImport() {
    if (!file || !preview) {
      return;
    }
    setImporting(true);
    setImportError(null);
    setImportMessage(null);
    const targetCustomerId = customerId;
    try {
      const formData = new FormData();
      formData.append("customerId", String(targetCustomerId));
      formData.append("file", file);
      formData.append("mappingMode", mapping.mode);
      formData.append("dateCol", mapping.dateCol);
      formData.append("descriptionCol", mapping.descriptionCol);
      formData.append("amountCol", mapping.amountCol);
      formData.append("directionCol", mapping.directionCol);
      formData.append("debitCol", mapping.debitCol);
      formData.append("creditCol", mapping.creditCol);
      const response = await fetch("/api/statements/import", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setImportError(data.error ?? "Could not import statement.");
        return;
      }
      setImportMessage(
        data.message ??
          "Statement imported. Review categories and internal transfers before scoring.",
      );
      await refreshTransactions(targetCustomerId);
    } catch {
      setImportError("Could not import statement.");
    } finally {
      setImporting(false);
    }
  }

  const visibleTransactions =
    txData && txData.customerId === customerId ? txData.rows : [];
  const displayedTransactions = visibleTransactions.slice(-100);

  const previewColumns: DataTableColumn<Record<string, string | number>>[] =
    preview?.columns.map((column) => {
      const hasValues = preview.preview.some(
        (row) => row[column] !== "" && row[column] !== undefined,
      );
      const numericOnly =
        hasValues &&
        preview.preview.every(
          (row) =>
            row[column] === "" ||
            row[column] === undefined ||
            typeof row[column] === "number",
        );
      return {
        key: column,
        header: column,
        align: numericOnly ? "right" : "left",
      };
    }) ?? [];

  const txCsvRows: CsvValue[][] = visibleTransactions.map((row) =>
    TX_HEADERS.map(
      (header) => (row as unknown as Record<string, CsvValue>)[header],
    ),
  );

  let mappingWarning: string | null = null;
  if (!mapping.dateCol || !mapping.descriptionCol) {
    mappingWarning = "Select the date and description columns.";
  } else if (mapping.mode === "debit_credit") {
    if (!mapping.debitCol || !mapping.creditCol) {
      mappingWarning = "Select both a debit column and a credit column.";
    } else if (mapping.debitCol === mapping.creditCol) {
      mappingWarning = "Select separate debit and credit columns.";
    }
  } else if (!mapping.amountCol) {
    mappingWarning =
      "Select an amount column, or switch to separate debit and credit columns.";
  } else if (mapping.directionCol === NO_DIRECTION) {
    mappingWarning =
      "Select a direction column. Alternatively, prepare a standard CSV with credit/debit direction.";
  }

  return (
    <>
      <div className="field field-medium">
        <label className="field-label" htmlFor="statement-customer">
          Select customer
        </label>
        <div className="select-wrap">
          <select
            id="statement-customer"
            className="input select"
            value={customerId}
            onChange={(event) => setCustomerId(Number(event.target.value))}
          >
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.customer_ref} — {customer.full_name} (ID {customer.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="body-text">
        Upload a CSV or Excel statement. Map the date, description and either
        an amount with a credit/debit direction column, or separate debit and
        credit columns. Optional: category, balance.
      </p>

      <div className="field">
        <label className="field-label" htmlFor="statement-file">
          Choose statement file
        </label>
        <FileUploader
          fileName={file?.name ?? null}
          onFile={handleFile}
          busy={previewLoading || importing}
        />
      </div>

      {previewLoading ? (
        <p className="caption loading-line">
          <span className="spinner spinner-dark" aria-hidden="true" /> Reading
          statement...
        </p>
      ) : null}
      {fileError ? <Alert type="error">{fileError}</Alert> : null}

      {preview ? (
        <div className="preview-section">
          <p className="body-text preview-label">Statement preview</p>
          <DataTable
            columns={previewColumns}
            rows={preview.preview}
            emptyMessage="The statement has no data rows."
          />

          <div className="field field-medium">
            <label className="field-label" htmlFor="mappingMode">
              Column layout
            </label>
            <div className="select-wrap">
              <select
                id="mappingMode"
                className="input select"
                value={mapping.mode}
                onChange={(event) =>
                  handleMappingModeChange(event.target.value as MappingMode)
                }
              >
                <option value="amount">Amount and direction columns</option>
                <option value="debit_credit">
                  Separate debit and credit columns
                </option>
              </select>
            </div>
          </div>

          <div className="mapping-grid">
            <div className="field">
              <label className="field-label" htmlFor="dateCol">
                Date column
              </label>
              <div className="select-wrap">
                <select
                  id="dateCol"
                  className="input select"
                  value={mapping.dateCol}
                  onChange={(event) =>
                    setMapping((current) => ({
                      ...current,
                      dateCol: event.target.value,
                    }))
                  }
                >
                  {preview.columns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="descriptionCol">
                Description column
              </label>
              <div className="select-wrap">
                <select
                  id="descriptionCol"
                  className="input select"
                  value={mapping.descriptionCol}
                  onChange={(event) =>
                    setMapping((current) => ({
                      ...current,
                      descriptionCol: event.target.value,
                    }))
                  }
                >
                  {preview.columns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {mapping.mode === "amount" ? (
              <>
                <div className="field">
                  <label className="field-label" htmlFor="amountCol">
                    Amount column
                  </label>
                  <div className="select-wrap">
                    <select
                      id="amountCol"
                      className="input select"
                      value={mapping.amountCol}
                      onChange={(event) =>
                        setMapping((current) => ({
                          ...current,
                          amountCol: event.target.value,
                        }))
                      }
                    >
                      <option value="">Select column</option>
                      {preview.columns.map((column) => (
                        <option key={column} value={column}>
                          {column}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="directionCol">
                    Direction column
                  </label>
                  <div className="select-wrap">
                    <select
                      id="directionCol"
                      className="input select"
                      value={mapping.directionCol}
                      onChange={(event) =>
                        setMapping((current) => ({
                          ...current,
                          directionCol: event.target.value,
                        }))
                      }
                    >
                      {[NO_DIRECTION, ...preview.columns].map((column) => (
                        <option key={column} value={column}>
                          {column}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="field">
                  <label className="field-label" htmlFor="debitCol">
                    Debit column
                  </label>
                  <div className="select-wrap">
                    <select
                      id="debitCol"
                      className="input select"
                      value={mapping.debitCol}
                      onChange={(event) =>
                        setMapping((current) => ({
                          ...current,
                          debitCol: event.target.value,
                        }))
                      }
                    >
                      <option value="">Select column</option>
                      {preview.columns.map((column) => (
                        <option key={column} value={column}>
                          {column}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="creditCol">
                    Credit column
                  </label>
                  <div className="select-wrap">
                    <select
                      id="creditCol"
                      className="input select"
                      value={mapping.creditCol}
                      onChange={(event) =>
                        setMapping((current) => ({
                          ...current,
                          creditCol: event.target.value,
                        }))
                      }
                    >
                      <option value="">Select column</option>
                      {preview.columns.map((column) => (
                        <option key={column} value={column}>
                          {column}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>

          {mappingWarning ? (
            <Alert type="warning">{mappingWarning}</Alert>
          ) : (
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleImport}
                disabled={importing || previewLoading}
              >
                {importing ? (
                  <>
                    <span className="spinner" aria-hidden="true" /> Importing
                    statement...
                  </>
                ) : (
                  "Import and analyse statement"
                )}
              </button>
            </div>
          )}

          {importError ? <Alert type="error">{importError}</Alert> : null}
          {importMessage ? <Alert type="success">{importMessage}</Alert> : null}
        </div>
      ) : null}

      {visibleTransactions.length > 0 ? (
        <div className="imported-section">
          <h3 className="subheader">Imported transactions</h3>
          <DataTable
            columns={TX_COLUMNS}
            rows={displayedTransactions}
            maxHeight="26rem"
          />
          <CsvDownloadButton
            label="Download imported transactions CSV"
            filename={`${customerId}_transactions.csv`}
            headers={TX_HEADERS}
            rows={txCsvRows}
          />
        </div>
      ) : null}
    </>
  );
}
