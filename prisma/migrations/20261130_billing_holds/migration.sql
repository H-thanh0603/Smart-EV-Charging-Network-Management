-- Billing integrity: wallet preauth holds + pricing snapshot per session.
ALTER TABLE "Wallet" ADD COLUMN IF NOT EXISTS "heldAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ChargingSession" ADD COLUMN IF NOT EXISTS "pricingMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.0;

CREATE TABLE IF NOT EXISTS "WalletHold" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  CONSTRAINT "WalletHold_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "WalletHold_sessionId_key" ON "WalletHold"("sessionId");
CREATE INDEX IF NOT EXISTS "WalletHold_userId_status_idx" ON "WalletHold"("userId", "status");
