import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  validateDispute,
  calculateRefund,
  getAllowedDisputeTransitions,
  checkSLAViolation,
  getDisputeSLA,
  DisputeStatus,
  DisputeCategory,
} from "@/lib/dispute";
import { tierFromPoints } from "@/lib/session";
import { parseOrThrow, safeRoute, ApiError } from "@/lib/validation";
import { z } from "zod";

export const dynamic = "force-dynamic";

const disputeCreateSchema = z.object({
  sessionId: z.string().optional(),
  invoiceId: z.string().optional(),
  category: z.string().min(1),
  description: z.string().min(10).max(2000),
});

const disputeUpdateSchema = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
  resolution: z.string().max(2000).optional(),
  refundAmount: z.number().int().min(0).optional(),
  compensationPoints: z.number().int().min(0).optional(),
});

// GET: List disputes (admin sees all, user sees own)
export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN", "CUSTOMER"]);
  if (!user_g.ok) return user_g.response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");

  // Store disputes in AuditLog with action="DISPUTE"
  const where: Prisma.AuditLogWhereInput = { action: "DISPUTE" };
  if (user_g.user.role !== "ADMIN") {
    where.actorId = user_g.user.id;
  }

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  type DisputeDetail = {
    sessionId?: string;
    invoiceId?: string;
    category: DisputeCategory;
    description?: string;
    status?: DisputeStatus;
    resolution?: string;
    amount?: number;
    refundAmount?: number;
    compensationPoints?: number;
  };

  type DisputeRecord = {
    id: string;
    userId: string;
    sessionId?: string;
    invoiceId?: string;
    category: DisputeCategory;
    description: string;
    status: DisputeStatus;
    resolution?: string;
    refundAmount?: number;
    compensationPoints?: number;
    createdAt: Date;
    updatedAt: Date;
  };

  // Parse dispute data from detail field
  const disputes = logs
    .map((log): DisputeRecord | null => {
      try {
        const data = JSON.parse(log.detail || "{}") as Partial<DisputeDetail>;
        return {
          id: log.entityId || log.id,
          userId: log.actorId || "",
          sessionId: data.sessionId,
          invoiceId: data.invoiceId,
          category: (data.category || "OTHER") as DisputeCategory,
          description: data.description || "",
          status: (data.status || "OPEN") as DisputeStatus,
          resolution: data.resolution,
          refundAmount: data.refundAmount,
          compensationPoints: data.compensationPoints,
          createdAt: log.createdAt,
          updatedAt: log.createdAt,
        };
      } catch {
        return null;
      }
    })
    .filter((d): d is DisputeRecord => d !== null);

  // Filter by status/category if provided
  let filtered = disputes;
  if (status) filtered = filtered.filter((d) => d.status === status);
  if (category) filtered = filtered.filter((d) => d.category === category);

  // Add SLA info
  const withSLA = filtered.map((d) => {
    const violation = checkSLAViolation({
      ...d,
      createdAt: new Date(d.createdAt),
      updatedAt: new Date(d.updatedAt),
    });
    const sla = getDisputeSLA(d.category);
    return { ...d, sla, violation };
  });

  return NextResponse.json({ disputes: withSLA, total: withSLA.length });
}

// POST: Create dispute
export const POST = safeRoute(async (req: NextRequest) => {
  const user_g = await requireRole(req, ["ADMIN", "CUSTOMER"]);
  if (!user_g.ok) return user_g.response;

  const data = await parseOrThrow(req, disputeCreateSchema);

  const validation = validateDispute(data);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const disputeId = `DISP-${Date.now().toString(36).toUpperCase()}`;

  // Store in AuditLog
  await prisma.auditLog.create({
    data: {
      actorId: user_g.user.id,
      role: user_g.user.role,
      action: "DISPUTE",
      entity: "Dispute",
      entityId: disputeId,
      detail: JSON.stringify({
        ...data,
        status: "OPEN",
        createdAt: new Date().toISOString(),
      }),
      ip: req.headers.get("x-forwarded-for") || "unknown",
    },
  });

  return NextResponse.json({
    id: disputeId,
    status: "OPEN",
    message: "Khiếu nại đã được ghi nhận. Chúng tôi sẽ phản hồi trong 2 giờ.",
  }, { status: 201 });
});

// PUT: Update dispute status
export const PUT = safeRoute(async (req: NextRequest) => {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const { id, status: newStatus, resolution, refundAmount, compensationPoints } = await parseOrThrow(req, disputeUpdateSchema);

  // Find the dispute
  const log = await prisma.auditLog.findFirst({
    where: { entityId: id, action: "DISPUTE" },
  });
  if (!log) {
    return NextResponse.json({ error: "Dispute not found" }, { status: 404 });
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(log.detail || "{}") as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu khiếu nại hỏng" }, { status: 500 });
  }
  const currentStatus = data.status as DisputeStatus;

  // Check allowed transition
  const allowed = getAllowedDisputeTransitions(currentStatus);
  if (!allowed.includes(newStatus as DisputeStatus)) {
    return NextResponse.json(
      { error: `Không thể chuyển từ ${currentStatus} sang ${newStatus}`, allowed },
      { status: 400 }
    );
  }

  // Calculate refund if needed
  let finalRefund = refundAmount;
  if (newStatus === "REFUNDED" && !finalRefund) {
    const refund = calculateRefund(
      data.category as DisputeCategory,
      Number(data.amount || 0)
    );
    finalRefund = refund.refundAmount;
  }

  // Update — refund tiền vào ví + cộng điểm đền bù, atomic cùng log
  // dispute (trước đây chỉ sửa chữ trong detail, tiền/điểm không về user)
  const updatedDetail = {
    ...data,
    status: newStatus,
    resolution,
    refundAmount: finalRefund,
    compensationPoints,
    updatedAt: new Date().toISOString(),
  };

  const userId = log.actorId;
  const refundVnd = newStatus === "REFUNDED" ? finalRefund || 0 : 0;
  const compPoints = newStatus === "COMPENSATED" ? compensationPoints || 0 : 0;

  await prisma.$transaction(async (tx) => {
    // Khóa row AuditLog bằng FOR UPDATE — chống 2 admin duyệt song song trên READ COMMITTED
    const lockedRows = await tx.$queryRaw<Array<{ id: string; detail: string | null }>>`
      SELECT "id", "detail" FROM "AuditLog" WHERE "id" = ${log.id} FOR UPDATE
    `;
    const fresh = lockedRows[0];
    let freshData: Record<string, unknown>;
    try {
      freshData = JSON.parse(fresh?.detail || "{}") as Record<string, unknown>;
    } catch {
      throw new ApiError("Dữ liệu khiếu nại hỏng", 500, "DISPUTE_CORRUPT");
    }
    if (freshData.status !== currentStatus) {
      throw new ApiError(`Trạng thái đã đổi bởi người khác (hiện: ${String(freshData.status)})`, 409, "DISPUTE_CONFLICT");
    }
    // Chống double-refund xuyên endpoint (PUT /admin/disputes vs POST /invoices/[id]/refund)
    const linkedInvoiceId = typeof freshData.invoiceId === "string" && freshData.invoiceId ? freshData.invoiceId : null;
    if (newStatus === "REFUNDED" && linkedInvoiceId) {
      const invClaimed = await tx.invoice.updateMany({
        where: { id: linkedInvoiceId, status: "PAID" },
        data: { status: "REFUNDED" },
      });
      if (invClaimed.count === 0) {
        throw new ApiError("Hóa đơn đã được hoàn tiền hoặc không ở trạng thái PAID", 409, "INVOICE_NOT_REFUNDABLE");
      }
    }
    await tx.auditLog.update({
      where: { id: log.id },
      data: { detail: JSON.stringify(updatedDetail) },
    });
    if (userId && refundVnd > 0) {
      const wallet = await tx.wallet.upsert({
        where: { userId },
        update: { balance: { increment: refundVnd } },
        create: { userId, balance: refundVnd },
      });
      await tx.walletTransaction.create({
        data: { userId, type: "REFUND", amount: refundVnd, balance: wallet.balance, note: `Hoàn tiền khiếu nại ${id}` },
      });
    }
    if (userId && compPoints > 0) {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { loyaltyPoints: { increment: compPoints } },
        select: { loyaltyPoints: true },
      });
      const newPoints = updatedUser.loyaltyPoints;
      await tx.user.update({ where: { id: userId }, data: { loyaltyTier: tierFromPoints(newPoints) } });
      await tx.loyaltyTransaction.create({
        data: { userId, type: "EARN", points: compPoints, balance: newPoints, reason: `Đền bù khiếu nại ${id}` },
      });
    }
  });

  return NextResponse.json({
    id,
    transition: `${currentStatus} → ${newStatus}`,
    refundAmount: finalRefund,
    compensationPoints,
  });
});
