import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { maintenanceUpdateSchema, parseBody } from "@/lib/validation";

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  // Admin + tech xử lý ticket; tech chỉ được phép sửa ticket mình được giao.
  const user_g = await requireRole(req, ["ADMIN", "TECHNICIAN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  const parsed = await parseBody(req, maintenanceUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const ticket = await prisma.maintenanceTicket.findUnique({ where: { id: params.id } });
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (user.role === "TECHNICIAN" && ticket.assignedToId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Field whitelist — trước đây raw body đổ thẳng vào update (mass assignment:
  // tech có thể ghi đè createdById/assignedToId/stationId…).
  const data: {
    status?: string;
    priority?: string;
    description?: string;
    assignedToId?: string | null;
    resolvedAt?: Date;
  } = {};
  if (body.status !== undefined) data.status = body.status;
  if (body.priority !== undefined) data.priority = body.priority;
  if (body.description !== undefined) data.description = body.description;
  // Chỉ ADMIN được gán lại người xử lý
  if (body.assignedToId !== undefined && user.role === "ADMIN") data.assignedToId = body.assignedToId || null;

  if (body.status === "RESOLVED") {
    data.resolvedAt = new Date();
    // Chỉ giải phóng slot nếu ticket này đang gắn slot và slot đang ở MAINTENANCE
    // (tránh đá văng slot đang có session ACTIVE của người khác)
    if (ticket.slotId) {
      await prisma.slot.updateMany({
        where: { id: ticket.slotId, status: "MAINTENANCE" },
        data: { status: "AVAILABLE", lastError: null },
      });
    }
  }
  const updated = await prisma.maintenanceTicket.update({ where: { id: params.id }, data });
  return NextResponse.json(updated);
}
