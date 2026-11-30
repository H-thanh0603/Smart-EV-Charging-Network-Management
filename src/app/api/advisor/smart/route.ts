import { NextRequest, NextResponse } from "next/server";
import { recommendCharging } from "@/lib/advisor";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function num(v: string | null): number | undefined {
  if (v == null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export async function GET(req: NextRequest) {
  const limited = await checkRateLimit(`advisor:${getClientIp(req)}`, 20, 60_000);
  if (limited) return limited;

  const q = req.nextUrl.searchParams;
  const lat = num(q.get("lat"));
  const lng = num(q.get("lng"));
  if ((lat == null) !== (lng == null)) {
    return NextResponse.json({ error: "lat và lng phải đi cùng nhau" }, { status: 400 });
  }
  if (lat != null && (lat < -90 || lat > 90 || lng! < -180 || lng! > 180)) {
    return NextResponse.json({ error: "Tọa độ không hợp lệ" }, { status: 400 });
  }

  try {
    const recommendations = await recommendCharging({
      lat,
      lng,
      connectorType: q.get("connectorType") || undefined,
      energyKwh: num(q.get("energyKwh")),
      limit: num(q.get("limit")),
    });
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      assumptions: {
        speedKmh: 28,
        chargerEfficiency: 0.9,
        note: "Điểm gợi ý cân bằng giá realtime, thời gian di chuyển/chờ/sạc, công suất và availability. Đây là thuật toán deterministic có giải thích, không phải dự báo cam kết.",
      },
      recommendations,
    });
  } catch (e) {
    return NextResponse.json({ error: "Không thể tạo gợi ý sạc lúc này" }, { status: 500 });
  }
}
