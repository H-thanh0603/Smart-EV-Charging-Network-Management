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
import { parseOrThrow, safeRoute } from "@/lib/validation";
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
  const where: any = { action: "DISPUTE" };
  if (user_g.user.role !== "ADMIN") {
    where.actorId = user_g.user.id;
  }

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  // Parse dispute data from detail field
  const disputes = logs
    .map((log) => {
      try {
        const data = JSON.parse(log.detail || "{}");
        return {
          id: log.entityId,
          userId: log.actorId,
          sessionId: data.sessionId,
          invoiceId: data.invoiceId,
          category: data.category,
          description: data.description,
          status: data.status || "OPEN",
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
    .filter(Boolean);

  // Filter by status/category if provided
  let filtered = disputes;
  if (status) filtered = filtered.filter((d: any) => d.status === status);
  if (category) filtered = filtered.filter((d: any) => d.category === category);

  // Add SLA info
  const withSLA = filtered.map((d: any) => {
    const violation = checkSLAViolation({
      ...d,
      createdAt: new Date(d.createdAt),
      updatedAt: new Date(d.updatedAt),
    });
    const sla = getDisputeSLA(d.category as DisputeCategory);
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
export async function PUT(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const body = await req.json();
  const { id, status: newStatus, resolution, refundAmount, compensationPoints } = body;

  if (!id || !newStatus) {
    return NextResponse.json({ error: "Missing id or status" }, { status: 400 });
  }

  // Find the dispute
  const log = await prisma.auditLog.findFirst({
    where: { entityId: id, action: "DISPUTE" },
  });
  if (!log) {
    return NextResponse.json({ error: "Dispute not found" }, { status: 404 });
  }

  const data = JSON.parse(log.detail || "{}");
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
      data.amount || 0
    );
    finalRefund = refund.refundAmount;
  }

  // Update
  const updatedDetail = {
    ...data,
    status: newStatus,
    resolution,
    refundAmount: finalRefund,
    compensationPoints,
    updatedAt: new Date().toISOString(),
  };

  await prisma.auditLog.update({
    where: { id: log.id },
    data: { detail: JSON.stringify(updatedDetail) },
  });

  return NextResponse.json({
    id,
    transition: `${currentStatus} → ${newStatus}`,
    refundAmount: finalRefund,
    compensationPoints,
  });
}
