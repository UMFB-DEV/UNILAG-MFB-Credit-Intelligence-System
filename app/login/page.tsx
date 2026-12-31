import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { Alert } from "@/components/ui/Alert";
import { AppHeading } from "@/components/ui/AppHeading";
import { getSessionUser } from "@/lib/auth";
import { bootstrapConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="login-layout">
      <main className="login-main">
        <AppHeading />
        <h2 className="page-header">Sign in</h2>

        {!bootstrapConfigured() ? (
          <>
            <Alert type="warning">
              No administrator has been configured. Set CIS_BOOTSTRAP_USER and
              CIS_BOOTSTRAP_PASSWORD environment variables, then restart the app.
            </Alert>
            <pre className="code-block">{`Windows PowerShell example:
$env:CIS_BOOTSTRAP_USER='admin'
$env:CIS_BOOTSTRAP_PASSWORD='Use-A-Strong-Unique-Password'
$env:AUTH_SECRET='Use-A-Long-Random-Secret'
npm run dev`}</pre>
          </>
        ) : null}

        <LoginForm />

        <Alert type="info">
          Development note: configure the first administrator through environment
          variables. Do not use sample credentials in production.
        </Alert>
      </main>
    </div>
  );
}
