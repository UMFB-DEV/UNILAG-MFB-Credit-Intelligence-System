import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { Alert } from "@/components/ui/Alert";
import { getSessionUser } from "@/lib/auth";
import { canAccessAdministration } from "@/lib/options";
import { getAuditLogs } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AdministrationPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  if (!canAccessAdministration(user.role)) {
    return (
      <>
        <h2 className="page-header">Administration</h2>
        <Alert type="error">
          Only Administrator or Risk users can access configuration.
        </Alert>
      </>
    );
  }

  const auditLogs = await getAuditLogs(300);

  return (
    <>
      <h2 className="page-header">Administration</h2>
      <AdminPanel auditLogs={auditLogs} />
    </>
  );
}
