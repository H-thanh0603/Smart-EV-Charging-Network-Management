-- Enforce financial ledger & single-active-session-per-slot invariants at the database layer.

-- Normalize any legacy inconsistent rows before adding CHECK constraints
UPDATE "Wallet" SET "balance" = 0 WHERE "balance" < 0;
UPDATE "Wallet" SET "heldAmount" = 0 WHERE "heldAmount" < 0;
UPDATE "Wallet" SET "heldAmount" = "balance" WHERE "heldAmount" > "balance";

ALTER TABLE "Wallet"
  DROP CONSTRAINT IF EXISTS "wallet_balance_non_negative",
  DROP CONSTRAINT IF EXISTS "wallet_held_non_negative",
  DROP CONSTRAINT IF EXISTS "wallet_held_lte_balance";

ALTER TABLE "Wallet"
  ADD CONSTRAINT "wallet_balance_non_negative" CHECK ("balance" >= 0),
  ADD CONSTRAINT "wallet_held_non_negative" CHECK ("heldAmount" >= 0),
  ADD CONSTRAINT "wallet_held_lte_balance" CHECK ("heldAmount" <= "balance");

-- At most one ACTIVE charging session per slot at any instant
CREATE UNIQUE INDEX IF NOT EXISTS "charging_session_one_active_per_slot"
  ON "ChargingSession" ("slotId")
  WHERE "status" = 'ACTIVE';
