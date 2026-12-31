import {
  AssessmentRunner,
  type AssessmentCustomerOption,
} from "@/components/assessments/AssessmentRunner";
import { Alert } from "@/components/ui/Alert";
import { listCustomers } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AssessmentPage() {
  const customers: AssessmentCustomerOption[] = (await listCustomers()).map(
    (customer) => ({
      id: customer.id,
      customer_ref: customer.customer_ref,
      full_name: customer.full_name,
    }),
  );

  return (
    <>
      <h2 className="page-header">Run Credit Assessment</h2>
      {customers.length === 0 ? (
        <Alert type="info">Register a customer first.</Alert>
      ) : (
        <AssessmentRunner customers={customers} />
      )}
    </>
  );
}
