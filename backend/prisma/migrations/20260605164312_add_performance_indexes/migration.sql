-- CreateIndex
CREATE INDEX "CommissionTransaction_paymentType_idx" ON "CommissionTransaction"("paymentType");

-- CreateIndex
CREATE INDEX "CommissionTransaction_productType_idx" ON "CommissionTransaction"("productType");

-- CreateIndex
CREATE INDEX "CommissionTransaction_transactionDate_agencyId_idx" ON "CommissionTransaction"("transactionDate", "agencyId");
