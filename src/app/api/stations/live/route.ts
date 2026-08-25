import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getLiveStations } from "@/lib/live";

export async function GET(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const result = await getLiveStations();
  return NextResponse.json(result);
}
