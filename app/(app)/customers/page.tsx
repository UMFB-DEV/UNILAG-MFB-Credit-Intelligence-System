import { CustomerForm } from "@/components/customers/CustomerForm";
import { Alert } from "@/components/ui/Alert";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { listCustomers } from "@/lib/queries";
import type { Customer } from "@/lib/types";

export const dynamic = "force-dynamic";

const columns: DataTableColumn<Customer>[] = [
  { key: "id", header: "id", align: "right" },
  { key: "customer_ref", header: "customer_ref" },
  { key: "full_name", header: "full_name" },
  { key: "branch", header: "branch" },
  { key: "segment", header: "segment" },
  { key: "monthly_net_income", header: "monthly_net_income", align: "right" },
  { key: "account_age_months", header: "account_age_months", align: "right" },
];

export default async function CustomersPage() {
  const customers = await listCustomers();

  return (
    <>
      <h2 className="page-header">Customer Management</h2>

      <CustomerForm />

      <h3 className="subheader">Registered customers</h3>
      {customers.length > 0 ? (
        <DataTable columns={columns} rows={customers} maxHeight="26rem" />
      ) : (
        <Alert type="info">No customers registered yet.</Alert>
      )}
    </>
  );
}
