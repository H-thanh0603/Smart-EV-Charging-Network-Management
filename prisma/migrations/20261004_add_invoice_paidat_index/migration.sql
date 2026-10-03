-- Index cho query doanh thu theo trạng thái + thời gian thanh toán
-- (admin/revenue, operator/revenue, live stream aggregate theo paidAt)
CREATE INDEX "Invoice_status_paidAt_idx" ON "Invoice"("status", "paidAt");
