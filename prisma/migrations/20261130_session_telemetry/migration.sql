-- Live session telemetry: latest-value cache columns on ChargingSession
-- + MeterReading time-series table fed by OCPP MeterValues.
ALTER TABLE "ChargingSession" ADD COLUMN IF NOT EXISTS "livePowerKw" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "liveSocPercent" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "liveEnergyKwh" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "lastTelemetryAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "MeterReading" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "transactionId" TEXT,
  "ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "energyWh" DOUBLE PRECISION,
  "powerKw" DOUBLE PRECISION,
  "socPercent" DOUBLE PRECISION,
  "voltageV" DOUBLE PRECISION,
  "currentA" DOUBLE PRECISION,
  CONSTRAINT "MeterReading_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "MeterReading_sessionId_ts_idx" ON "MeterReading"("sessionId", "ts");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MeterReading_sessionId_fkey') THEN
    ALTER TABLE "MeterReading" ADD CONSTRAINT "MeterReading_sessionId_fkey"
      FOREIGN KEY ("sessionId") REFERENCES "ChargingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
