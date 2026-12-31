import * as XLSX from "xlsx";
import { classifyDescription } from "./scoring";

export type RawStatementRow = Record<string, unknown>;

export interface ParsedStatement {
  columns: string[];
  rows: RawStatementRow[];
}

export type ColumnMappingMode = "amount" | "debit_credit";

export interface ColumnMapping {
  mode: ColumnMappingMode;
  dateCol: string;
  descriptionCol: string;
  amountCol: string;
  directionCol: string;
  debitCol: string;
  creditCol: string;
}

export const NO_DIRECTION_COLUMN = "—";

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

export function suggestColumnMapping(columns: string[]): ColumnMapping {
  const fallback: ColumnMapping = {
    mode: "amount",
    dateCol: columns[0] ?? "",
    descriptionCol: columns[0] ?? "",
    amountCol: columns[0] ?? "",
    directionCol: NO_DIRECTION_COLUMN,
    debitCol: "",
    creditCol: "",
  };
  if (columns.length === 0) {
    return fallback;
  }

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
    return {
      mode: "debit_credit",
      dateCol,
      descriptionCol,
      amountCol: "",
      directionCol: NO_DIRECTION_COLUMN,
      debitCol,
      creditCol,
    };
  }

  const amountCol =
    columns[lower.findIndex((column) => column.includes("amount"))] ??
    columns[0] ??
    "";
  const directionIndex = lower.findIndex((column) =>
    ["direction", "type", "dr/cr"].includes(column),
  );
  return {
    mode: "amount",
    dateCol,
    descriptionCol,
    amountCol,
    directionCol:
      directionIndex >= 0 ? columns[directionIndex] : NO_DIRECTION_COLUMN,
    debitCol: "",
    creditCol: "",
  };
}

export interface PreparedTransaction {
  txn_date: string;
  description: string;
  amount: number;
  direction: "credit" | "debit";
  category: string;
  is_internal_transfer: number;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function formatUtcDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function validDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function normalizeDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : formatUtcDate(value);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value >= 20000 && value <= 80000) {
      const date = new Date(
        Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000,
      );
      return formatUtcDate(date);
    }
    if (Number.isInteger(value) && value >= 19000101 && value <= 29991231) {
      const text = String(value);
      return validDate(
        Number(text.slice(0, 4)),
        Number(text.slice(4, 6)),
        Number(text.slice(6, 8)),
      );
    }
    return null;
  }

  const text = String(value).trim();
  if (!text) {
    return null;
  }

  const iso = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
  if (iso) {
    return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  const compact = text.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) {
    return validDate(
      Number(compact[1]),
      Number(compact[2]),
      Number(compact[3]),
    );
  }

  const slash = text.match(/^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/);
  if (slash) {
    const first = Number(slash[1]);
    const second = Number(slash[3]);
    const year = Number(slash[4]);
    if (first > 12 && second <= 12) {
      return validDate(year, second, first);
    }
    return validDate(year, first, second);
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    return formatUtcDate(parsed);
  }
  return null;
}

export function normalizeAmount(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  let text = String(value).trim();
  if (!text) {
    return null;
  }
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  text = text.replace(/[₦$€£,\s]/g, "");
  if (!text || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) {
    return null;
  }
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return negative ? -Math.abs(parsed) : parsed;
}

export function normalizeDirection(value: unknown): "credit" | "debit" | null {
  if (value === null || value === undefined) {
    return null;
  }
  const text = String(value).trim().toLowerCase();
  if (text === "credit" || text === "cr" || text === "c") {
    return "credit";
  }
  if (text === "debit" || text === "dr" || text === "d") {
    return "debit";
  }
  return null;
}

export function previewCell(value: unknown): string | number {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : formatUtcDate(value);
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : "";
  }
  if (typeof value === "boolean") {
    return value ? "TRUE" : "FALSE";
  }
  if (typeof value === "object") {
    return String(value);
  }
  return value as string;
}

function cellText(value: unknown): string {
  const displayed = previewCell(value);
  return String(displayed).trim();
}

function buildColumns(headerRow: unknown[]): string[] {
  const seen = new Map<string, number>();
  return headerRow.map((cell, index) => {
    const base = cellText(cell) || `Column ${index + 1}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base} (${count})`;
  });
}

function excelSerialToDate(serial: number): string | null {
  const parts = XLSX.SSF.parse_date_code(serial) as
    | { y?: number; m?: number; d?: number }
    | undefined;
  if (!parts || !parts.y || !parts.m || !parts.d) {
    return null;
  }
  return validDate(parts.y, parts.m, parts.d);
}

function sheetCellValue(cell: XLSX.CellObject): unknown {
  const isDateFormatted =
    typeof cell.z === "string" && Boolean(XLSX.SSF.is_date(cell.z));
  if ((cell.t === "n" || cell.t === "d") && isDateFormatted) {
    if (typeof cell.v === "number" && Number.isFinite(cell.v)) {
      const formatted = excelSerialToDate(cell.v);
      if (formatted) {
        return formatted;
      }
    }
    if (cell.v instanceof Date && !Number.isNaN(cell.v.getTime())) {
      return formatUtcDate(cell.v);
    }
  }

  switch (cell.t) {
    case "n":
      return typeof cell.v === "number" && Number.isFinite(cell.v) ? cell.v : "";
    case "b":
      return cell.v ? "TRUE" : "FALSE";
    case "e":
      return "";
    case "s":
      return cell.v === null || cell.v === undefined ? "" : String(cell.v);
    case "d":
      return cell.v instanceof Date && !Number.isNaN(cell.v.getTime())
        ? formatUtcDate(cell.v)
        : "";
    default:
      return previewCell(cell.v);
  }
}

export async function parseStatementFile(file: File): Promise<ParsedStatement> {
  const lowerName = file.name.toLowerCase();
  if (!/\.(csv|xlsx|xls)$/.test(lowerName)) {
    throw new Error("Unsupported file type. Upload a CSV, XLSX or XLS statement.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let workbook: XLSX.WorkBook;
  try {
    // Keep date cells as serial numbers with their number format attached.
    // Converting formatted serials ourselves avoids timezone shifts on servers.
    workbook = XLSX.read(buffer, {
      type: "buffer",
      cellDates: false,
      cellNF: true,
      cellText: true,
    });
  } catch (error) {
    throw new Error(
      `Could not read statement: ${error instanceof Error ? error.message : "invalid file"}`,
    );
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("The statement file is empty.");
  }
  const sheet = workbook.Sheets[sheetName];
  const reference = sheet["!ref"];
  if (!reference) {
    throw new Error("The statement file is empty.");
  }

  const range = XLSX.utils.decode_range(reference);
  const grid: unknown[][] = [];
  for (let r = range.s.r; r <= range.e.r; r += 1) {
    const row: unknown[] = [];
    let hasData = false;
    for (let c = range.s.c; c <= range.e.c; c += 1) {
      const address = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[address] as XLSX.CellObject | undefined;
      const value = cell ? sheetCellValue(cell) : "";
      row.push(value);
      if (value !== "" && value !== null && value !== undefined) {
        hasData = true;
      }
    }
    if (hasData) {
      grid.push(row);
    }
  }

  if (grid.length === 0) {
    throw new Error("The statement file is empty.");
  }

  const columns = buildColumns(grid[0] ?? []);
  const rows: RawStatementRow[] = grid.slice(1).map((row) => {
    const record: RawStatementRow = {};
    columns.forEach((column, index) => {
      record[column] = row[index] ?? "";
    });
    return record;
  });

  return { columns, rows };
}

function rowAmountAndDirection(
  row: RawStatementRow,
  mapping: ColumnMapping,
): { amount: number; direction: "credit" | "debit" } | null {
  if (mapping.mode === "debit_credit") {
    const debit = normalizeAmount(row[mapping.debitCol]);
    const credit = normalizeAmount(row[mapping.creditCol]);
    const hasDebit = debit !== null && Math.abs(debit) > 0;
    const hasCredit = credit !== null && Math.abs(credit) > 0;
    if (hasDebit === hasCredit) {
      return null;
    }
    if (hasCredit) {
      return { amount: Math.abs(credit as number), direction: "credit" };
    }
    return { amount: Math.abs(debit as number), direction: "debit" };
  }

  const rawAmount = normalizeAmount(row[mapping.amountCol]);
  const direction = normalizeDirection(row[mapping.directionCol]);
  if (rawAmount === null || !direction) {
    return null;
  }
  return { amount: Math.abs(rawAmount), direction };
}

export function buildPreparedTransactions(
  rows: RawStatementRow[],
  mapping: ColumnMapping,
): PreparedTransaction[] {
  const prepared: PreparedTransaction[] = [];
  for (const row of rows) {
    const txnDate = normalizeDate(row[mapping.dateCol]);
    if (!txnDate) {
      continue;
    }
    const parsedAmount = rowAmountAndDirection(row, mapping);
    if (!parsedAmount) {
      continue;
    }
    const description = cellText(row[mapping.descriptionCol]);
    const { category, isInternalTransfer } = classifyDescription(description);
    prepared.push({
      txn_date: txnDate,
      description,
      amount: parsedAmount.amount,
      direction: parsedAmount.direction,
      category,
      is_internal_transfer: isInternalTransfer ? 1 : 0,
    });
  }
  return prepared;
}
