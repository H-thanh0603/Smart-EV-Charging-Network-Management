-- Phase C: database optimization
-- 1) Indexes phục vụ query lịch sử đặt chỗ, lookup slot theo trạm,
--    đối soát ví theo payment, đếm voucher usage
-- CreateIndex
CREATE INDEX "Reservation_userId_startTime_idx" ON "Reservation"("userId", "startTime");

-- CreateIndex
CREATE INDEX "Slot_stationId_idx" ON "Slot"("stationId");

-- CreateIndex
CREATE INDEX "VoucherUsage_voucherId_userId_idx" ON "VoucherUsage"("voucherId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "VoucherUsage_voucherId_userId_invoiceId_key" ON "VoucherUsage"("voucherId", "userId", "invoiceId");

-- CreateIndex
CREATE INDEX "WalletTransaction_paymentId_idx" ON "WalletTransaction"("paymentId");

-- 2) Exclusion constraint chống double-book ở tầng DB (safety net cho race
--    READ COMMITTED mà check findFirst phía app không chặn nổi).
--    Chỉ áp dụng cho status đang chiếm slot; CANCELLED/COMPLETED được chồng lấn tự do.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Reservation" ADD CONSTRAINT "reservation_no_overlap" EXCLUDE USING gist (
  "slotId" WITH =,
  tsrange("startTime", "endTime", '[)') WITH &&
) WHERE ("status" IN ('PENDING', 'CONFIRMED', 'CHECKED_IN'));
