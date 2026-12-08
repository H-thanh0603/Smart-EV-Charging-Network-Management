-- Migrate 17 status/role/type string columns to native PostgreSQL enums.
-- Preserves reservation_no_overlap GiST exclusion constraint and charging_session_one_active_per_slot partial index.

CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'DRIVER', 'TECHNICIAN', 'OPERATOR', 'ADMIN');
CREATE TYPE "LoyaltyTier" AS ENUM ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM');
CREATE TYPE "StationStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'UNDER_INSPECTION', 'CONFIGURING', 'TESTING', 'ACTIVE', 'MAINTENANCE', 'INACTIVE', 'REJECTED', 'SUSPENDED', 'DEACTIVATED');
CREATE TYPE "SlotStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'CHARGING', 'MAINTENANCE', 'OFFLINE');
CREATE TYPE "ReservationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED');
CREATE TYPE "AgentIntentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'EXPIRED');
CREATE TYPE "SessionStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');
CREATE TYPE "InvoiceStatus" AS ENUM ('UNPAID', 'PAID', 'REFUNDED');
CREATE TYPE "PaymentMethod" AS ENUM ('WALLET', 'WALLET_AUTO', 'VNPAY', 'MOMO', 'CASH');
CREATE TYPE "WalletHoldStatus" AS ENUM ('ACTIVE', 'CAPTURED', 'RELEASED');
CREATE TYPE "WalletTransactionType" AS ENUM ('TOPUP', 'PAYMENT', 'REFUND', 'PENALTY');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED');
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
CREATE TYPE "NotificationType" AS ENUM ('INFO', 'SUCCESS', 'WARNING', 'ERROR', 'ALERT');
CREATE TYPE "LoyaltyTransactionType" AS ENUM ('EARN', 'REDEEM', 'TIER_BONUS');
CREATE TYPE "VoucherType" AS ENUM ('PERCENT', 'FIXED');

-- Drop constraints/indexes whose WHERE predicate references text columns being altered to enums
ALTER TABLE "Reservation" DROP CONSTRAINT IF EXISTS "reservation_no_overlap";
DROP INDEX IF EXISTS "charging_session_one_active_per_slot";

-- User
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "UserRole" USING (
  CASE WHEN UPPER("role") IN ('CUSTOMER', 'DRIVER', 'TECHNICIAN', 'OPERATOR', 'ADMIN')
    THEN UPPER("role")::"UserRole"
    ELSE 'CUSTOMER'::"UserRole"
  END
);
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'CUSTOMER'::"UserRole";

ALTER TABLE "User" ALTER COLUMN "loyaltyTier" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "loyaltyTier" TYPE "LoyaltyTier" USING (
  CASE WHEN UPPER("loyaltyTier") IN ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM')
    THEN UPPER("loyaltyTier")::"LoyaltyTier"
    ELSE 'BRONZE'::"LoyaltyTier"
  END
);
ALTER TABLE "User" ALTER COLUMN "loyaltyTier" SET DEFAULT 'BRONZE'::"LoyaltyTier";

-- Station
ALTER TABLE "Station" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Station" ALTER COLUMN "status" TYPE "StationStatus" USING (
  CASE WHEN UPPER("status") IN ('DRAFT', 'PENDING_REVIEW', 'UNDER_INSPECTION', 'CONFIGURING', 'TESTING', 'ACTIVE', 'MAINTENANCE', 'INACTIVE', 'REJECTED', 'SUSPENDED', 'DEACTIVATED')
    THEN UPPER("status")::"StationStatus"
    ELSE 'ACTIVE'::"StationStatus"
  END
);
ALTER TABLE "Station" ALTER COLUMN "status" SET DEFAULT 'ACTIVE'::"StationStatus";

-- Slot
ALTER TABLE "Slot" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Slot" ALTER COLUMN "status" TYPE "SlotStatus" USING (
  CASE WHEN UPPER("status") IN ('AVAILABLE', 'OCCUPIED', 'CHARGING', 'MAINTENANCE', 'OFFLINE')
    THEN UPPER("status")::"SlotStatus"
    ELSE 'AVAILABLE'::"SlotStatus"
  END
);
ALTER TABLE "Slot" ALTER COLUMN "status" SET DEFAULT 'AVAILABLE'::"SlotStatus";

-- Reservation
ALTER TABLE "Reservation" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Reservation" ALTER COLUMN "status" TYPE "ReservationStatus" USING (
  CASE
    WHEN UPPER("status") = 'RESERVED' THEN 'PENDING'::"ReservationStatus"
    WHEN UPPER("status") IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED')
      THEN UPPER("status")::"ReservationStatus"
    ELSE 'PENDING'::"ReservationStatus"
  END
);
ALTER TABLE "Reservation" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"ReservationStatus";

-- AgentIntent
ALTER TABLE "AgentIntent" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "AgentIntent" ALTER COLUMN "status" TYPE "AgentIntentStatus" USING (
  CASE WHEN UPPER("status") IN ('PENDING', 'CONFIRMED', 'EXPIRED')
    THEN UPPER("status")::"AgentIntentStatus"
    ELSE 'PENDING'::"AgentIntentStatus"
  END
);
ALTER TABLE "AgentIntent" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"AgentIntentStatus";

-- ChargingSession
ALTER TABLE "ChargingSession" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "ChargingSession" ALTER COLUMN "status" TYPE "SessionStatus" USING (
  CASE WHEN UPPER("status") IN ('ACTIVE', 'COMPLETED', 'CANCELLED')
    THEN UPPER("status")::"SessionStatus"
    ELSE 'ACTIVE'::"SessionStatus"
  END
);
ALTER TABLE "ChargingSession" ALTER COLUMN "status" SET DEFAULT 'ACTIVE'::"SessionStatus";

-- Invoice
ALTER TABLE "Invoice" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Invoice" ALTER COLUMN "status" TYPE "InvoiceStatus" USING (
  CASE WHEN UPPER("status") IN ('UNPAID', 'PAID', 'REFUNDED')
    THEN UPPER("status")::"InvoiceStatus"
    ELSE 'UNPAID'::"InvoiceStatus"
  END
);
ALTER TABLE "Invoice" ALTER COLUMN "status" SET DEFAULT 'UNPAID'::"InvoiceStatus";

ALTER TABLE "Invoice" ALTER COLUMN "paymentMethod" TYPE "PaymentMethod" USING (
  CASE
    WHEN "paymentMethod" IS NULL THEN NULL
    WHEN UPPER("paymentMethod") IN ('WALLET', 'WALLET_AUTO', 'VNPAY', 'MOMO', 'CASH')
      THEN UPPER("paymentMethod")::"PaymentMethod"
    ELSE 'WALLET'::"PaymentMethod"
  END
);

-- WalletHold
ALTER TABLE "WalletHold" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "WalletHold" ALTER COLUMN "status" TYPE "WalletHoldStatus" USING (
  CASE WHEN UPPER("status") IN ('ACTIVE', 'CAPTURED', 'RELEASED')
    THEN UPPER("status")::"WalletHoldStatus"
    ELSE 'ACTIVE'::"WalletHoldStatus"
  END
);
ALTER TABLE "WalletHold" ALTER COLUMN "status" SET DEFAULT 'ACTIVE'::"WalletHoldStatus";

-- WalletTransaction
ALTER TABLE "WalletTransaction" ALTER COLUMN "type" TYPE "WalletTransactionType" USING (
  CASE WHEN UPPER("type") IN ('TOPUP', 'PAYMENT', 'REFUND', 'PENALTY')
    THEN UPPER("type")::"WalletTransactionType"
    ELSE 'PAYMENT'::"WalletTransactionType"
  END
);

-- Payment
ALTER TABLE "Payment" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Payment" ALTER COLUMN "status" TYPE "PaymentStatus" USING (
  CASE WHEN UPPER("status") IN ('PENDING', 'SUCCESS', 'FAILED')
    THEN UPPER("status")::"PaymentStatus"
    ELSE 'PENDING'::"PaymentStatus"
  END
);
ALTER TABLE "Payment" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PaymentStatus";

-- MaintenanceTicket
ALTER TABLE "MaintenanceTicket" ALTER COLUMN "priority" DROP DEFAULT;
ALTER TABLE "MaintenanceTicket" ALTER COLUMN "priority" TYPE "TicketPriority" USING (
  CASE WHEN UPPER("priority") IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
    THEN UPPER("priority")::"TicketPriority"
    ELSE 'MEDIUM'::"TicketPriority"
  END
);
ALTER TABLE "MaintenanceTicket" ALTER COLUMN "priority" SET DEFAULT 'MEDIUM'::"TicketPriority";

ALTER TABLE "MaintenanceTicket" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "MaintenanceTicket" ALTER COLUMN "status" TYPE "TicketStatus" USING (
  CASE WHEN UPPER("status") IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')
    THEN UPPER("status")::"TicketStatus"
    ELSE 'OPEN'::"TicketStatus"
  END
);
ALTER TABLE "MaintenanceTicket" ALTER COLUMN "status" SET DEFAULT 'OPEN'::"TicketStatus";

-- Notification
ALTER TABLE "Notification" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "Notification" ALTER COLUMN "type" TYPE "NotificationType" USING (
  CASE WHEN UPPER("type") IN ('INFO', 'SUCCESS', 'WARNING', 'ERROR', 'ALERT')
    THEN UPPER("type")::"NotificationType"
    ELSE 'INFO'::"NotificationType"
  END
);
ALTER TABLE "Notification" ALTER COLUMN "type" SET DEFAULT 'INFO'::"NotificationType";

-- LoyaltyTransaction
ALTER TABLE "LoyaltyTransaction" ALTER COLUMN "type" TYPE "LoyaltyTransactionType" USING (
  CASE WHEN UPPER("type") IN ('EARN', 'REDEEM', 'TIER_BONUS')
    THEN UPPER("type")::"LoyaltyTransactionType"
    ELSE 'EARN'::"LoyaltyTransactionType"
  END
);

-- Voucher
ALTER TABLE "Voucher" ALTER COLUMN "type" TYPE "VoucherType" USING (
  CASE WHEN UPPER("type") IN ('PERCENT', 'FIXED')
    THEN UPPER("type")::"VoucherType"
    ELSE 'FIXED'::"VoucherType"
  END
);

-- Recreate exclusion constraint and partial unique index on enum columns
ALTER TABLE "Reservation"
  ADD CONSTRAINT "reservation_no_overlap"
  EXCLUDE USING gist (
    "slotId" WITH =,
    tsrange("startTime", "endTime", '[)') WITH &&
  )
  WHERE ("status" IN ('PENDING'::"ReservationStatus", 'CONFIRMED'::"ReservationStatus", 'CHECKED_IN'::"ReservationStatus"));

CREATE UNIQUE INDEX "charging_session_one_active_per_slot"
  ON "ChargingSession" ("slotId")
  WHERE "status" = 'ACTIVE'::"SessionStatus";
