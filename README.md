# UNILAG MFB Credit Intelligence System — MVP 0.1

Next.js web MVP for internal credit decision support. The app is a web conversion of the original Streamlit prototype: it keeps the same interface, customer and statement workflows, PostgreSQL data model, weighted scoring rules, CSV exports, roles and audit events.

## What is included

- Next.js App Router interface with responsive desktop and mobile navigation.
- Customer profile registration and editing.
- CSV, XLSX and XLS bank statement upload with preview and column mapping.
- Support for statements with either an amount + direction layout or separate debit and credit columns.
- Narration-based transaction categorisation and internal-transfer flagging.
- Traditional and behavioural weighted scoring engines.
- Cash-flow, disposable-income and proposed-installment indicators.
- Assessment history, CSV downloads and audit events.
- Local username/password sign-in with role labels and restricted administration.

## Important limitations

This is a **development MVP**, not a production-ready banking application. It has not undergone security testing, regulatory review, penetration testing, model validation or UAT. The local PostgreSQL database and local session-cookie authentication are for development only. Production deployment should use enterprise identity with MFA, TLS, managed secrets, encryption/key management, backup/DR, monitoring, secure API gateways and independent security review. Password change/reset flows and rate limiting are not implemented.

The scoring weights and risk bands are illustrative initial rules. They must be approved by UMFB Risk/Credit/Compliance and calibrated against actual historical repayment outcomes before being used in lending decisions. No automated approval or decline is performed.

Statement categorisation is heuristic. Credit officers must review transaction categories and internal transfers. PDF parsing, direct BankOne APIs, bureau APIs, BVN/NIN integrations, full approval workflow and predictive AI are not implemented in this MVP.

## Requirements

- Node.js 20.9 or later (developed with Node 26).
- npm.
- Docker Desktop (for the included PostgreSQL Compose service) or an existing PostgreSQL 17+ database.

## Run locally

1. Create your local environment file and edit the values:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   Set `DATABASE_URL` to your PostgreSQL connection string. The included Compose service uses `postgresql://postgres:postgres@localhost:5433/credit_intelligence?schema=public`.

2. Start PostgreSQL:

   ```powershell
   docker compose up -d db
   ```

3. Install dependencies (this also generates the Prisma client):

   ```powershell
   npm install
   ```

4. Apply database migrations:

   ```powershell
   npm run db:deploy
   ```

   During development, use `npm run db:migrate` to create and apply new migrations instead.

5. Start the development server:

   ```powershell
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000).

The first administrator is created automatically on sign-in when no user with that username exists, provided `CIS_BOOTSTRAP_USER` and `CIS_BOOTSTRAP_PASSWORD` are set. Set `AUTH_SECRET` to a long random value. Restart the server after changing environment variables. Do not commit `.env.local` or local database files to source control.

For a production-mode build locally:

```powershell
npm run build
npm run start
```

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL connection string used by Prisma. |
| `CIS_BOOTSTRAP_USER` | Username of the initial Administrator created on first sign-in. |
| `CIS_BOOTSTRAP_PASSWORD` | Strong temporary password for the initial Administrator. No default credentials are provided. |
| `AUTH_SECRET` | Secret used to sign the `cis_session` cookie. A development fallback exists, but always set a strong unique value. |

Environment variables can also be supplied directly in the shell. For example, in PowerShell:

```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/credit_intelligence?schema=public"
$env:CIS_BOOTSTRAP_USER="admin"
$env:CIS_BOOTSTRAP_PASSWORD="Use-A-Strong-Unique-Password"
$env:AUTH_SECRET="Use-A-Long-Random-Secret"
npm run dev
```

On macOS/Linux:

```bash
export DATABASE_URL="postgresql://postgres:postgres@localhost:5433/credit_intelligence?schema=public"
export CIS_BOOTSTRAP_USER="admin"
export CIS_BOOTSTRAP_PASSWORD="Use-A-Strong-Unique-Password"
export AUTH_SECRET="Use-A-Long-Random-Secret"
npm run dev
```

If the bootstrap variables are absent, the login page displays a configuration warning.

## Database and data

Prisma manages the PostgreSQL schema (`users`, `customers`, `transactions`, `assessments` and `audit_logs`). The schema source of truth is `prisma/schema.prisma`, with migrations in `prisma/migrations/`. Apply existing migrations with `npm run db:deploy`; create new ones with `npm run db:migrate`. The generated Prisma client is written to `lib/generated/prisma`, which is ignored by git and regenerated on install/build.

The Prisma CLI uses `prisma.config.ts`, which loads `.env.local` before `.env` for local commands. The Next.js app reads `DATABASE_URL` from the process environment.

Bootstrap credentials only create a user when that username does not already exist. Later administrators and other users are created from the **Administration** page, where temporary passwords must be at least 12 characters.

## Statement format

Two column layouts are supported; column names can be adjusted in the UI after upload.

**Amount + direction**

- date
- description
- amount
- direction (`credit`/`cr`/`c` or `debit`/`dr`/`d`)

```csv
date,description,amount,direction
2026-10-01,SALARY PAYROLL OCT,450000,credit
2026-10-03,Rent payment,60000,debit
```

**Separate debit and credit columns**

- date (for example `Transaction Date` or `Value Date`)
- description (for example `Narration`)
- debit (for example `Debit` or `Withdrawal`)
- credit (for example `Credit` or `Deposit`)

```csv
Transaction Date,Narration,Debit,Credit
2026-10-01,SALARY PAYROLL OCT,,450000
2026-10-03,Rent payment,60000,
```

The mapper pre-selects a sensible layout and columns for common bank exports. For debit/credit statements, a row must have a non-zero value in exactly one of the two columns; rows with both columns populated or both empty are skipped. In amount + direction statements, rows with an invalid date, amount or direction are skipped.

Additional columns (including opening/closing balance or totals) are previewed but not imported. Excel date cells and formatted date serials are supported. Review imported data before scoring. Duplicate detection is not implemented; avoid importing the same statement twice.

## Initial scoring

Traditional score: 1,000 maximum, using repayment history (250), repayment capacity (200), indebtedness (150), employment/business stability (100), savings relationship (100), bureau information (100), relationship (50), documentation (50).

Behavioural score: 1,000 maximum, using income consistency (200), cash-flow stability (150), balance behaviour (100), savings (100), spending (100), transaction patterns (100), obligations (100), account stability (50), financial discipline (50), transaction risk indicators (50).

Combined score:

- 50% traditional + 50% behavioural when statement data exists.
- If statement data is absent, the behavioural component is set to neutral 500 and data quality is marked as no statement. The report must not be treated as a complete behavioural assessment.

Risk bands: 850+ very low; 750–849 low; 650–749 moderate; 550–649 high; below 550 very high. These are draft internal bands only.

## Roles

- **Credit Officer**: create customer profiles, import statements, run assessments.
- **Risk**: operational access plus administration; can create users.
- **Branch User**: role label only; branch-scoped customer and assessment access is a production enhancement.
- **Management**: role label only; read-only enforcement is a production enhancement.
- **Administrator**: application administration and user creation.

Administration pages and user-creation APIs are restricted server-side to **Administrator** and **Risk** users. Other role permissions and branch-level row security are not yet enforced: every authenticated user can access the operational customer, statement and assessment workflows. Production RBAC and branch scoping must be completed before live use.

## Sessions and audit

Passwords are stored as PBKDF2-HMAC-SHA256 hashes with per-user salts. Successful sign-in sets an HMAC-signed, `HttpOnly`, `SameSite=Lax` session cookie for 12 hours. Signing out clears the cookie. Customer creation/update, statement imports, assessments and user creation write audit events visible on the Administration page.

## Project structure

- `app/` — App Router pages, authenticated layout, API route handlers and global Streamlit-style CSS.
- `components/` — shared shell/UI components and page-specific client components.
- `lib/` — Prisma/PostgreSQL connection, auth/password handling, scoring engine, queries, statement parsing, formatting and options.
- `prisma/` — Prisma schema and PostgreSQL migrations.
- `prisma.config.ts` — Prisma CLI configuration and local environment loading.
- `compose.yaml` — local PostgreSQL 17 database service.
- `app.py`, `requirements.txt` — original Streamlit prototype, retained only as a reference and not used by the Next.js app.

## Quality checks

```powershell
npm run typecheck
npm run lint
npm run build
```
