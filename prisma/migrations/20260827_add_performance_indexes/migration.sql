-- Performance Indexes for V-GREEN
-- Added: 2026-08-27
-- Purpose: Optimize common query patterns against the actual Prisma schema.
-- NOTE: This migration originally referenced a legacy snake_case schema
-- (users/password_hash/chargers/location...) that never existed in this app,
-- making a fresh database impossible to migrate. The indexes below match the
-- real camelCase Prisma tables/columns.

-- ============================================================
-- EXTENSIONS FOR SEARCH
-- ============================================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================
-- USER / FLEET / VEHICLE INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_user_role" ON "User"("role");
CREATE INDEX IF NOT EXISTS "idx_user_deleted_at" ON "User"("deletedAt");
CREATE INDEX IF NOT EXISTS "idx_vehicle_user_id" ON "Vehicle"("userId");
CREATE INDEX IF NOT EXISTS "idx_vehicle_fleet_id" ON "Vehicle"("fleetId");
CREATE INDEX IF NOT EXISTS "idx_vehicle_active" ON "Vehicle"("active");

-- ============================================================
-- STATION / SLOT INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_station_status" ON "Station"("status");
CREATE INDEX IF NOT EXISTS "idx_station_city_district" ON "Station"("city", "district");
CREATE INDEX IF NOT EXISTS "idx_station_lat_lng" ON "Station"("lat", "lng");
CREATE INDEX IF NOT EXISTS "idx_station_brand" ON "Station"("brand");
CREATE INDEX IF NOT EXISTS "idx_station_name_trgm" ON "Station" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "idx_station_address_trgm" ON "Station" USING GIN ("address" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "idx_slot_status" ON "Slot"("status");
CREATE INDEX IF NOT EXISTS "idx_slot_station_status" ON "Slot"("stationId", "status");
CREATE INDEX IF NOT EXISTS "idx_slot_connector_power" ON "Slot"("connectorType", "powerKw");
CREATE INDEX IF NOT EXISTS "idx_slot_last_heartbeat" ON "Slot"("lastHeartbeat");

-- ============================================================
-- RESERVATION / SESSION INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_reservation_status_start_time" ON "Reservation"("status", "startTime");
CREATE INDEX IF NOT EXISTS "idx_reservation_end_time" ON "Reservation"("endTime");
CREATE INDEX IF NOT EXISTS "idx_recurring_reservation_user_active" ON "RecurringReservation"("userId", "active");

CREATE INDEX IF NOT EXISTS "idx_charging_session_slot_status" ON "ChargingSession"("slotId", "status");
CREATE INDEX IF NOT EXISTS "idx_charging_session_start_time" ON "ChargingSession"("startTime");
CREATE INDEX IF NOT EXISTS "idx_charging_session_end_time" ON "ChargingSession"("endTime");

-- ============================================================
-- BILLING / WALLET INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_invoice_created_at" ON "Invoice"("createdAt");
CREATE INDEX IF NOT EXISTS "idx_invoice_payment_method" ON "Invoice"("paymentMethod");
CREATE INDEX IF NOT EXISTS "idx_payment_user_status" ON "Payment"("userId", "status");
CREATE INDEX IF NOT EXISTS "idx_payment_status_created_at" ON "Payment"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "idx_wallet_transaction_type_created_at" ON "WalletTransaction"("type", "createdAt");

-- ============================================================
-- OPERATIONS / CX INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_maintenance_station_status" ON "MaintenanceTicket"("stationId", "status");
CREATE INDEX IF NOT EXISTS "idx_maintenance_assignee_status" ON "MaintenanceTicket"("assignedToId", "status");
CREATE INDEX IF NOT EXISTS "idx_maintenance_priority_status" ON "MaintenanceTicket"("priority", "status");
CREATE INDEX IF NOT EXISTS "idx_notification_created_at" ON "Notification"("createdAt");
CREATE INDEX IF NOT EXISTS "idx_review_station_rating" ON "Review"("stationId", "rating");
CREATE INDEX IF NOT EXISTS "idx_loyalty_transaction_user_created" ON "LoyaltyTransaction"("userId", "createdAt");

-- ============================================================
-- COMMERCE / INTEGRATION INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_voucher_active_valid_until" ON "Voucher"("active", "validUntil");
CREATE INDEX IF NOT EXISTS "idx_tariff_active_hours" ON "Tariff"("active", "startHour", "endHour");
CREATE INDEX IF NOT EXISTS "idx_webhook_active" ON "Webhook"("active");
CREATE INDEX IF NOT EXISTS "idx_webhook_log_webhook_created" ON "WebhookLog"("webhookId", "createdAt");
CREATE INDEX IF NOT EXISTS "idx_api_key_active" ON "ApiKey"("active");
