import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/auth";
import { maintenanceCreateSchema, parseBody } from "@/lib/validation";

export async function GET(req: NextRequest) {
  // ADMIN xem tất cả; TECHNICIAN chỉ thấy ticket mình được giao.
  // CUSTOMER/DRIVER không có nghiệp vụ bảo trì → chặn (trước đây lộ toàn bộ ticket nội bộ).
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "TECHNICIAN"].includes(user.role))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const where = user.role === "TECHNICIAN" ? { assignedToId: user.id } : {};
  const tickets = await prisma.maintenanceTicket.findMany({
    where,
    include: {
      station: { select: { name: true } },
      slot: { select: { slotNumber: true } },
      createdBy: { select: { name: true } },
      assignedTo: { select: { name: true } }
    },
    orderBy: { createdAt: "desc" }
  });
  return NextResponse.json(tickets);
}

export async function POST(req: NextRequest) {
  // Chỉ ADMIN/TECHNICIAN tạo ticket + chuyển slot sang MAINTENANCE.
  const user = await requireRole(req, ["ADMIN", "TECHNICIAN"]);
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = await parseBody(req, maintenanceCreateSchema);
  if (!parsed.ok) return parsed.response;
  const { stationId, slotId, title, description, priority, assignedToId } = parsed.data;

  const station = await prisma.station.findUnique({ where: { id: stationId }, select: { id: true } });
  if (!station) return NextResponse.json({ error: "Trạm không tồn tại" }, { status: 400 });
  if (slotId) {
    const slot = await prisma.slot.findUnique({ where: { id: slotId }, select: { id: true } });
    if (!slot) return NextResponse.json({ error: "Slot không tồn tại" }, { status: 400 });
  }

  const ticket = await prisma.maintenanceTicket.create({
    data: {
      stationId, slotId: slotId || null, title, description,
      priority,
      createdById: user.id,
      assignedToId: assignedToId || null,
      status: "OPEN"
    }
  });
  if (slotId) {
    await prisma.slot.update({ where: { id: slotId }, data: { status: "MAINTENANCE" } });
  }
  if (assignedToId) {
    await prisma.notification.create({
      data: { userId: assignedToId, title: "Ticket bảo trì mới", message: title, type: "ALERT", link: "/admin/maintenance" }
    });
  }
  return NextResponse.json(ticket);
}
