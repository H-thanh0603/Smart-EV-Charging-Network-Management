// Reset + seed PostgreSQL test DB trước mỗi test file (chạy qua tsx --test với DATABASE_URL).
import { NextRequest } from "next/server";
import { prisma } from "../src/lib/prisma";
import { invalidateTariffCache } from "../src/lib/session";
import { signAccessToken } from "../src/lib/auth";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  process.env.JWT_SECRET = "test-jwt-secret-key-min-32-chars-ok";
}
if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET.length < 16) {
  process.env.JWT_REFRESH_SECRET = "test-refresh-secret-min-32-chars-ok";
}

export async function resetDb() {
  invalidateTariffCache();
  // Xóa theo thứ tự FK
  await prisma.meterReading.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.chargingSession.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.agentIntent.deleteMany();
  await prisma.voucherUsage.deleteMany();
  await prisma.loyaltyTransaction.deleteMany();
  await prisma.walletTransaction.deleteMany();
  await prisma.walletHold.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.maintenanceTicket.deleteMany();
  await prisma.review.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.slot.deleteMany();
  await prisma.station.deleteMany();
  await prisma.tariff.deleteMany();
  await prisma.voucher.deleteMany();
  await prisma.fleet.deleteMany();
  await prisma.user.deleteMany();
}

export function authRequest(
  url: string,
  user: { id: string; email: string; role: string; tokenVersion?: number },
  init?: { method?: string; body?: unknown; headers?: Record<string, string> }
): NextRequest {
  const token = signAccessToken({
    id: user.id,
    email: user.email,
    role: user.role,
    ver: user.tokenVersion ?? 0,
  });
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...(init?.headers ?? {}),
  };
  let body: string | undefined;
  if (init?.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  return new NextRequest(url, {
    method: init?.method ?? "GET",
    headers,
    body,
  });
}

export async function seedUser(overrides: Record<string, unknown> = {}) {
  return prisma.user.create({
    data: { email: "test@test.com", password: "x", name: "Tester", role: "CUSTOMER", ...overrides },
  });
}

export async function seedStation() {
  return prisma.station.create({
    data: { name: "Trạm Test", address: "HN", city: "Hà Nội", status: "ACTIVE" },
  });
}

export async function seedSlot(stationId: string, overrides: Record<string, unknown> = {}) {
  return prisma.slot.create({
    data: { slotNumber: "A1", connectorType: "CCS2", powerKw: 60, status: "AVAILABLE", stationId, ...overrides },
  });
}

export async function seedTariff() {
  return prisma.tariff.create({
    data: { name: "Giờ bình thường", startHour: 0, endHour: 24, ratePerKwh: 3210, active: true },
  });
}
