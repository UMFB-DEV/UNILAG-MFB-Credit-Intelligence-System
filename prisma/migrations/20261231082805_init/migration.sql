-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "salt" TEXT NOT NULL,
    "role" VARCHAR(40) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" SERIAL NOT NULL,
    "customer_ref" VARCHAR(60) NOT NULL,
    "full_name" VARCHAR(200) NOT NULL,
    "account_number" VARCHAR(40),
    "branch" VARCHAR(100),
    "segment" VARCHAR(40) NOT NULL,
    "phone" VARCHAR(40),
    "email" VARCHAR(200),
    "employment_type" VARCHAR(40),
    "employer_or_business" VARCHAR(200),
    "months_employed" INTEGER NOT NULL DEFAULT 0,
    "monthly_net_income" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "monthly_expenses" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "existing_monthly_debt" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "previous_loans" INTEGER NOT NULL DEFAULT 0,
    "repaid_loans" INTEGER NOT NULL DEFAULT 0,
    "late_payments" INTEGER NOT NULL DEFAULT 0,
    "max_days_past_due" INTEGER NOT NULL DEFAULT 0,
    "restructured_loans" INTEGER NOT NULL DEFAULT 0,
    "written_off_loans" INTEGER NOT NULL DEFAULT 0,
    "bureau_status" VARCHAR(60) DEFAULT 'Not checked',
    "bureau_adverse" BOOLEAN NOT NULL DEFAULT false,
    "account_age_months" INTEGER NOT NULL DEFAULT 0,
    "avg_monthly_savings" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "documentation_verified" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "txn_date" DATE NOT NULL,
    "description" TEXT,
    "amount" DECIMAL(18,2) NOT NULL,
    "direction" VARCHAR(10) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "is_internal_transfer" BOOLEAN NOT NULL DEFAULT false,
    "source_file" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessments" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "assessment_date" TIMESTAMPTZ(6) NOT NULL,
    "period_days" INTEGER NOT NULL,
    "traditional_score" DECIMAL(8,2) NOT NULL,
    "behavioural_score" DECIMAL(8,2) NOT NULL,
    "combined_score" DECIMAL(8,2) NOT NULL,
    "risk_band" VARCHAR(40) NOT NULL,
    "monthly_inflow" DECIMAL(18,2),
    "monthly_outflow" DECIMAL(18,2),
    "avg_daily_balance" DECIMAL(18,2),
    "disposable_income" DECIMAL(18,2),
    "proposed_installment" DECIMAL(18,2),
    "remaining_disposable" DECIMAL(18,2),
    "data_quality" VARCHAR(40),
    "rationale" TEXT,
    "model_version" VARCHAR(40) NOT NULL,
    "assessed_by" VARCHAR(100) NOT NULL,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "entity_type" VARCHAR(80),
    "entity_id" VARCHAR(120),
    "details" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "customers_customer_ref_key" ON "customers"("customer_ref");

-- CreateIndex
CREATE INDEX "idx_tx_customer_date" ON "transactions"("customer_id", "txn_date");

-- CreateIndex
CREATE INDEX "idx_assess_customer_date" ON "assessments"("customer_id", "assessment_date");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
