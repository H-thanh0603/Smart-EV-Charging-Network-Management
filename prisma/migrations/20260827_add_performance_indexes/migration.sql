-- Performance Indexes for V-GREEN
-- Added: 2026-08-27
-- Purpose: Optimize common query patterns

-- ============================================================
-- USER INDEXES
-- ============================================================
-- Login lookup (email + password)
CREATE INDEX IF NOT EXISTS "idx_users_email_password" ON "users"("email", "password_hash");

-- Role-based queries
CREATE INDEX IF NOT EXISTS "idx_users_role" ON "users"("role");

-- Active users
CREATE INDEX IF NOT EXISTS "idx_users_is_active" ON "users"("is_active");

-- Driver's vehicles
CREATE INDEX IF NOT EXISTS "idx_vehicles_driver_id" ON "vehicles"("driver_id");

-- ============================================================
-- STATION INDEXES
-- ============================================================
-- Location-based queries (PostGIS)
CREATE INDEX IF NOT EXISTS "idx_stations_location" ON "stations" USING GIST ("location");

-- Operator's stations
CREATE INDEX IF NOT EXISTS "idx_stations_operator_id" ON "stations"("operator_id");

-- Status queries
CREATE INDEX IF NOT EXISTS "idx_stations_status" ON "stations"("status");

-- Name search
CREATE INDEX IF NOT EXISTS "idx_stations_name_trgm" ON "stations" USING GIN ("name" gin_trgm_ops);

-- Address search
CREATE INDEX IF NOT EXISTS "idx_stations_address_trgm" ON "stations" USING GIN ("address" gin_trgm_ops);

-- ============================================================
-- CHARGER INDEXES
-- ============================================================
-- Station's chargers
CREATE INDEX IF NOT EXISTS "idx_chargers_station_id" ON "chargers"("station_id");

-- Charger status
CREATE INDEX IF NOT EXISTS "idx_chargers_status" ON "chargers"("status");

-- Charger type
CREATE INDEX IF NOT EXISTS "idx_chargers_type" ON "chargers"("charger_type");

-- ============================================================
-- SESSION INDEXES
-- ============================================================
-- Driver's sessions
CREATE INDEX IF NOT EXISTS "idx_sessions_driver_id" ON "charging_sessions"("driver_id");

-- Station's sessions
CREATE INDEX IF NOT EXISTS "idx_sessions_station_id" ON "charging_sessions"("station_id");

-- Session status
CREATE INDEX IF NOT EXISTS "idx_sessions_status" ON "charging_sessions"("status");

-- Session start time (for time-range queries)
CREATE INDEX IF NOT EXISTS "idx_sessions_start_time" ON "charging_sessions"("start_time");

-- Session end time
CREATE INDEX IF NOT EXISTS "idx_sessions_end_time" ON "charging_sessions"("end_time");

-- Composite index for common queries
CREATE INDEX IF NOT EXISTS "idx_sessions_driver_status" ON "charging_sessions"("driver_id", "status");

CREATE INDEX IF NOT EXISTS "idx_sessions_station_status" ON "charging_sessions"("station_id", "status");

CREATE INDEX IF NOT EXISTS "idx_sessions_time_range" ON "charging_sessions"("start_time", "end_time");

-- ============================================================
-- PAYMENT INDEXES
-- ============================================================
-- Session's payment
CREATE INDEX IF NOT EXISTS "idx_payments_session_id" ON "payments"("session_id");

-- Payment status
CREATE INDEX IF NOT EXISTS "idx_payments_status" ON "payments"("status");

-- Payment method
CREATE INDEX IF NOT EXISTS "idx_payments_method" ON "payments"("payment_method");

-- Payment created time
CREATE INDEX IF NOT EXISTS "idx_payments_created_at" ON "payments"("created_at");

-- ============================================================
-- WALLET INDEXES
-- ============================================================
-- Driver's wallet
CREATE INDEX IF NOT EXISTS "idx_wallets_driver_id" ON "wallets"("driver_id");

-- Wallet balance
CREATE INDEX IF NOT EXISTS "idx_wallets_balance" ON "wallets"("balance");

-- ============================================================
-- WALLET TRANSACTION INDEXES
-- ============================================================
-- Wallet's transactions
CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_wallet_id" ON "wallet_transactions"("wallet_id");

-- Transaction type
CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_type" ON "wallet_transactions"("type");

-- Transaction created time
CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_created_at" ON "wallet_transactions"("created_at");

-- Composite index for wallet history
CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_wallet_time" ON "wallet_transactions"("wallet_id", "created_at" DESC);

-- ============================================================
-- LOYALTY INDEXES
-- ============================================================
-- Driver's loyalty points
CREATE INDEX IF NOT EXISTS "idx_loyalty_points_driver_id" ON "loyalty_points"("driver_id");

-- Loyalty points balance
CREATE INDEX IF NOT EXISTS "idx_loyalty_points_balance" ON "loyalty_points"("balance");

-- Loyalty transaction history
CREATE INDEX IF NOT EXISTS "idx_loyalty_transactions_driver_id" ON "loyalty_transactions"("driver_id");

CREATE INDEX IF NOT EXISTS "idx_loyalty_transactions_created_at" ON "loyalty_transactions"("created_at");

-- ============================================================
-- VOUCHER INDEXES
-- ============================================================
-- Voucher code lookup
CREATE INDEX IF NOT EXISTS "idx_vouchers_code" ON "vouchers"("code");

-- Voucher status
CREATE INDEX IF NOT EXISTS "idx_vouchers_status" ON "vouchers"("status");

-- Voucher expiry
CREATE INDEX IF NOT EXISTS "idx_vouchers_expires_at" ON "vouchers"("expires_at");

-- ============================================================
-- REVIEW INDEXES
-- ============================================================
-- Station's reviews
CREATE INDEX IF NOT EXISTS "idx_reviews_station_id" ON "reviews"("station_id");

-- Review rating
CREATE INDEX IF NOT EXISTS "idx_reviews_rating" ON "reviews"("rating");

-- ============================================================
-- NOTIFICATION INDEXES
-- ============================================================
-- User's notifications
CREATE INDEX IF NOT EXISTS "idx_notifications_user_id" ON "notifications"("user_id");

-- Unread notifications
CREATE INDEX IF NOT EXISTS "idx_notifications_read" ON "notifications"("is_read");

-- Notification created time
CREATE INDEX IF NOT EXISTS "idx_notifications_created_at" ON "notifications"("created_at" DESC);

-- ============================================================
-- INVOICE INDEXES
-- ============================================================
-- Driver's invoices
CREATE INDEX IF NOT EXISTS "idx_invoices_driver_id" ON "invoices"("driver_id");

-- Invoice status
CREATE INDEX IF NOT EXISTS "idx_invoices_status" ON "invoices"("status");

-- Invoice created time
CREATE INDEX IF NOT EXISTS "idx_invoices_created_at" ON "invoices"("created_at");

-- ============================================================
-- OCPP INDEXES
-- ============================================================
-- Charge point identifier
CREATE INDEX IF NOT EXISTS "idx_charge_points_identifier" ON "charge_points"("identifier");

-- Charge point status
CREATE INDEX IF NOT EXISTS "idx_charge_points_status" ON "charge_points"("status");

-- ============================================================
-- RESERVATION INDEXES
-- ============================================================
-- Driver's reservations
CREATE INDEX IF NOT EXISTS "idx_reservations_driver_id" ON "reservations"("driver_id");

-- Station's reservations
CREATE INDEX IF NOT EXISTS "idx_reservations_station_id" ON "reservations"("station_id");

-- Reservation status
CREATE INDEX IF NOT EXISTS "idx_reservations_status" ON "reservations"("status");

-- Reservation time
CREATE INDEX IF NOT EXISTS "idx_reservations_start_time" ON "reservations"("start_time");

-- ============================================================
-- FULL-TEXT SEARCH INDEXES
-- ============================================================
-- Station full-text search (name + address)
CREATE INDEX IF NOT EXISTS "idx_stations_fulltext" ON "stations" USING GIN (
  to_tsvector('simple', coalesce("name", '') || ' ' || coalesce("address", ''))
);
