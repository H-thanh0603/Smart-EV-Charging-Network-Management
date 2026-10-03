-- Index cho query session theo user + status (list /sessions) và OCPP txn lookup
CREATE INDEX "ChargingSession_userId_status_idx" ON "ChargingSession"("userId", "status");
CREATE INDEX "ChargingSession_transactionId_idx" ON "ChargingSession"("transactionId");
