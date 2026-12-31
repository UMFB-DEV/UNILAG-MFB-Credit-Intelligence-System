import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { getCustomer } from "@/lib/queries";
import {
  buildPreparedTransactions,
  NO_DIRECTION_COLUMN,
  parseStatementFile,
  type ColumnMapping,
  type ColumnMappingMode,
} from "@/lib/statement";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Could not read statement: invalid upload." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "No statement file was provided." },
      { status: 400 },
    );
  }

  const customerId = Number(form.get("customerId"));
  if (!Number.isInteger(customerId) || !(await getCustomer(customerId))) {
    return NextResponse.json(
      { error: "Select a registered customer." },
      { status: 404 },
    );
  }

  const dateCol = String(form.get("dateCol") ?? "");
  const descriptionCol = String(form.get("descriptionCol") ?? "");
  const amountCol = String(form.get("amountCol") ?? "");
  const directionCol = String(form.get("directionCol") ?? "");
  const debitCol = String(form.get("debitCol") ?? "");
  const creditCol = String(form.get("creditCol") ?? "");
  const modeField = String(form.get("mappingMode") ?? "");
  const mode: ColumnMappingMode =
    modeField === "debit_credit" || modeField === "amount"
      ? modeField
      : debitCol || creditCol
        ? "debit_credit"
        : "amount";

  if (mode === "debit_credit") {
    if (!debitCol || !creditCol) {
      return NextResponse.json(
        { error: "Select both a debit column and a credit column." },
        { status: 400 },
      );
    }
    if (debitCol === creditCol) {
      return NextResponse.json(
        { error: "Select separate debit and credit columns." },
        { status: 400 },
      );
    }
  } else if (!directionCol || directionCol === NO_DIRECTION_COLUMN) {
    return NextResponse.json(
      {
        error:
          "Select a direction column. Alternatively, prepare a standard CSV with credit/debit direction.",
      },
      { status: 400 },
    );
  }

  const mapping: ColumnMapping =
    mode === "debit_credit"
      ? {
          mode,
          dateCol,
          descriptionCol,
          amountCol: "",
          directionCol: NO_DIRECTION_COLUMN,
          debitCol,
          creditCol,
        }
      : {
          mode,
          dateCol,
          descriptionCol,
          amountCol,
          directionCol,
          debitCol: "",
          creditCol: "",
        };

  let parsed: Awaited<ReturnType<typeof parseStatementFile>>;
  try {
    parsed = await parseStatementFile(file);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not read statement: invalid file.",
      },
      { status: 400 },
    );
  }

  const selectedColumns =
    mode === "debit_credit"
      ? [dateCol, descriptionCol, debitCol, creditCol]
      : [dateCol, descriptionCol, amountCol, directionCol];
  if (selectedColumns.some((column) => !parsed.columns.includes(column))) {
    return NextResponse.json(
      {
        error:
          mode === "debit_credit"
            ? "Select valid columns for date, description, debit and credit."
            : "Select valid columns for date, description, amount and direction.",
      },
      { status: 400 },
    );
  }

  const transactions = buildPreparedTransactions(parsed.rows, mapping);
  const now = new Date();

  try {
    await getPrisma().$transaction(async (tx) => {
      if (transactions.length > 0) {
        await tx.transaction.createMany({
          data: transactions.map((row) => ({
            customerId,
            txnDate: new Date(`${row.txn_date}T00:00:00.000Z`),
            description: row.description,
            amount: row.amount,
            direction: row.direction,
            category: row.category,
            isInternalTransfer: row.is_internal_transfer === 1,
            sourceFile: file.name,
            createdAt: now,
          })),
        });
      }
      await tx.auditLog.create({
        data: {
          username: user.username,
          action: "IMPORT_STATEMENT",
          entityType: "customer",
          entityId: String(customerId),
          details: `${file.name}: ${transactions.length} rows`.slice(0, 2000),
        },
      });
    });
  } catch {
    return NextResponse.json(
      { error: "Could not import the statement." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    imported: transactions.length,
    message: `Imported ${transactions.length} valid transactions. Please review categories and internal transfers before scoring.`,
  });
}
