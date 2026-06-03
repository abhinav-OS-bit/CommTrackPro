-- AlterTable
ALTER TABLE "Agency" DROP COLUMN IF EXISTS "stripeCustomerId",
DROP COLUMN IF EXISTS "stripeSubId",
ADD COLUMN IF NOT EXISTS "lemonSqueezyCustomerId" TEXT,
ADD COLUMN IF NOT EXISTS "lemonSqueezySubId" TEXT;

-- DropIndex
DROP INDEX IF EXISTS "Agency_stripeCustomerId_key";
DROP INDEX IF EXISTS "Agency_stripeSubId_key";

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Agency_lemonSqueezyCustomerId_key" ON "Agency"("lemonSqueezyCustomerId");
CREATE UNIQUE INDEX IF NOT EXISTS "Agency_lemonSqueezySubId_key" ON "Agency"("lemonSqueezySubId");

-- AlterTable
ALTER TABLE "Policy" ADD COLUMN IF NOT EXISTS "policyYear" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Policy_agencyId_carrierId_status_idx" ON "Policy"("agencyId", "carrierId", "status");
CREATE INDEX IF NOT EXISTS "Policy_agencyId_idx" ON "Policy"("agencyId");
CREATE INDEX IF NOT EXISTS "Policy_carrierId_idx" ON "Policy"("carrierId");
CREATE INDEX IF NOT EXISTS "Policy_producerId_idx" ON "Policy"("producerId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CommissionTransaction_agencyId_carrierId_statementPeriod_idx" ON "CommissionTransaction"("agencyId", "carrierId", "statementPeriod");
CREATE INDEX IF NOT EXISTS "CommissionTransaction_agencyId_idx" ON "CommissionTransaction"("agencyId");
CREATE INDEX IF NOT EXISTS "CommissionTransaction_carrierId_idx" ON "CommissionTransaction"("carrierId");
CREATE INDEX IF NOT EXISTS "CommissionTransaction_producerId_idx" ON "CommissionTransaction"("producerId");
CREATE INDEX IF NOT EXISTS "CommissionTransaction_statementId_idx" ON "CommissionTransaction"("statementId");
CREATE INDEX IF NOT EXISTS "CommissionTransaction_transactionDate_idx" ON "CommissionTransaction"("transactionDate");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "MissingPayment_agencyId_carrierId_statementPeriod_idx" ON "MissingPayment"("agencyId", "carrierId", "statementPeriod");
CREATE INDEX IF NOT EXISTS "MissingPayment_agencyId_idx" ON "MissingPayment"("agencyId");
CREATE INDEX IF NOT EXISTS "MissingPayment_carrierId_idx" ON "MissingPayment"("carrierId");
CREATE INDEX IF NOT EXISTS "MissingPayment_policyId_idx" ON "MissingPayment"("policyId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StatementRow_carrierId_idx" ON "StatementRow"("carrierId");
CREATE INDEX IF NOT EXISTS "StatementRow_matchedPolicyId_idx" ON "StatementRow"("matchedPolicyId");
CREATE INDEX IF NOT EXISTS "StatementRow_statementId_idx" ON "StatementRow"("statementId");

-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notificationPrefs" JSONB;
