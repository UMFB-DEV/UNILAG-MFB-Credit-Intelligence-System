import {
  StatementAnalysis,
  type CustomerOption,
} from "@/components/statements/StatementAnalysis";
import { Alert } from "@/components/ui/Alert";
import { listCustomers } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function StatementsPage() {
  const customers: CustomerOption[] = (await listCustomers()).map((customer) => ({
    id: customer.id,
    customer_ref: customer.customer_ref,
    full_name: customer.full_name,
  }));

  return (
    <>
      <h2 className="page-header">Bank Statement Upload and Analysis</h2>
      {customers.length === 0 ? (
        <Alert type="info">Register a customer first.</Alert>
      ) : (
        <StatementAnalysis customers={customers} />
      )}
    </>
  );
}
