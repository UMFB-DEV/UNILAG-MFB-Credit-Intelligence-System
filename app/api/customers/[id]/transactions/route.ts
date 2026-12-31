import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  countTransactions,
  getCustomer,
  getTransactions,
} from "@/lib/queries";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { id } = await params;
  const customerId = Number(id);
  if (!Number.isInteger(customerId) || !(await getCustomer(customerId))) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const daysParam = request.nextUrl.searchParams.get("days");
  const parsedDays = Number(daysParam ?? 3650);
  const days =
    Number.isFinite(parsedDays) && parsedDays >= 0
      ? Math.trunc(parsedDays)
      : 3650;

  if (request.nextUrl.searchParams.get("countOnly") === "1") {
    return NextResponse.json({
      count: await countTransactions(customerId, days),
    });
  }

  return NextResponse.json({
    transactions: await getTransactions(customerId, days),
  });
}
