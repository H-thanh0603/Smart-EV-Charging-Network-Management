-- Bảng propose→confirm cho action nhạy cảm qua agent layer
CREATE TABLE "AgentIntent" (
  "id" TEXT NOT NULL,
  "apiKeyId" TEXT NOT NULL,
  "action" TEXT NOT NULL DEFAULT 'reservation.create',
  "slotId" TEXT NOT NULL,
  "startTime" TIMESTAMP(3) NOT NULL,
  "endTime" TIMESTAMP(3) NOT NULL,
  "energyKwh" DOUBLE PRECISION,
  "pricePerKwh" DOUBLE PRECISION NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "reservationId" TEXT,
  "idempotencyKey" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgentIntent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AgentIntent_apiKeyId_idempotencyKey_key" ON "AgentIntent"("apiKeyId", "idempotencyKey");
CREATE INDEX "AgentIntent_status_expiresAt_idx" ON "AgentIntent"("status", "expiresAt");

ALTER TABLE "AgentIntent" ADD CONSTRAINT "AgentIntent_apiKeyId_fkey"
  FOREIGN KEY ("apiKeyId") REFERENCES "ApiKey"("id") ON DELETE CASCADE ON UPDATE CASCADE;
