import { NextRequest, NextResponse } from "next/server";
import { getLiveStations } from "@/lib/live";

export async function GET(_req: NextRequest) {
  const result = await getLiveStations();
  return NextResponse.json(result);
}
