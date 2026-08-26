import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, stationSchema, stationUpdateSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

async function checkAdmin(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u || u.role !== "ADMIN") return null;
  return u;
}

export async function POST(req: NextRequest) {
  const u = await checkAdmin(req);
  if (!u) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Field whitelist + type validation qua zod (coord NaN được zod nullable xử lý)
  const parsed = await parseBody(req, stationSchema);
  if (!parsed.ok) return parsed.response;
  const d = parsed.data;

  const station = await prisma.station.create({
    data: {
      // id tự sinh cuid — không dùng tên làm ID (trùng tên crash, đổi tên gãy FK)
      name: d.name, address: d.address, city: d.city,
      district: d.district ?? null,
      lat: d.lat ?? null,
      lng: d.lng ?? null,
      brand: d.brand || "V-GREEN",
      isPremium: !!d.isPremium,
      openHours: d.openHours || "24/7",
      phone: d.phone ?? null,
      description: d.description ?? null,
      amenities: d.amenities || "",
      imageUrl: d.imageUrl || null,
      thumbnailUrl: d.thumbnailUrl || d.imageUrl || null,
    }
  });
  await audit({ actorId: u.id, role: u.role, action: "CREATE", entity: "Station", entityId: station.id, detail: `${d.name} @ ${d.city}`, ip: getClientIp(req) });
  return NextResponse.json(station);
}

export async function PUT(req: NextRequest) {
  const u = await checkAdmin(req);
  if (!u) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = await parseBody(req, stationUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const { id, ...rest } = parsed.data;

  // Partial update — chỉ ghi đè trường client gửi lên (trước đây PUT overwrite
  // mọi field, field thiếu bị reset về default)
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rest)) {
    if (v !== undefined) data[k] = k === "imageUrl" || k === "thumbnailUrl" ? v || null : v;
  }
  const station = await prisma.station.update({ where: { id }, data });
  await audit({ actorId: u.id, role: u.role, action: "UPDATE", entity: "Station", entityId: id, detail: String(data.name ?? ""), ip: getClientIp(req) });
  return NextResponse.json(station);
}

export async function DELETE(req: NextRequest) {
  const u = await checkAdmin(req);
  if (!u) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Thiếu id" }, { status: 400 });

  // Data integrity: trạm đã có lịch sử (đặt chỗ/phiên sạc/ticket/review) thì
  // KHÔNG được xoá cứng — trước đây delete slots + station gây orphan/mất hoá đơn
  // hoặc FK violation 500. Đề nghị vô hiệu hoá (status INACTIVE) thay vì xoá.
  const [slots, tickets, reviews] = await Promise.all([
    prisma.slot.count({ where: { stationId: id } }),
    prisma.maintenanceTicket.count({ where: { stationId: id } }),
    prisma.review.count({ where: { stationId: id } }),
  ]);
  const [reservations, sessions] = await Promise.all([
    slots ? prisma.reservation.count({ where: { slot: { stationId: id } } }) : Promise.resolve(0),
    slots ? prisma.chargingSession.count({ where: { slot: { stationId: id } } }) : Promise.resolve(0),
  ]);
  if (reservations > 0 || sessions > 0 || tickets > 0 || reviews > 0) {
    return NextResponse.json(
      {
        error:
          `Trạm có lịch sử dữ liệu (${sessions} phiên sạc, ${reservations} đặt chỗ, ${tickets} ticket, ${reviews} review). ` +
          `Không thể xoá — hãy set status \"INACTIVE\" để ngừng hoạt động.`,
      },
      { status: 409 }
    );
  }

  // Trạm trơn: xoá slot rác rồi mới xoá trạm
  await prisma.$transaction([
    prisma.slot.deleteMany({ where: { stationId: id } }),
    prisma.station.delete({ where: { id } }),
  ]);
  await audit({ actorId: u.id, role: u.role, action: "DELETE", entity: "Station", entityId: id, ip: getClientIp(req) });
  return NextResponse.json({ ok: true });
}
