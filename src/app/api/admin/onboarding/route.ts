import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  validateOnboardingStep,
  getNextStatus,
  getAllowedTransitions,
  generateInspectionChecklist,
  OnboardingStatus,
} from "@/lib/onboarding";
import { parseOrThrow, safeRoute } from "@/lib/validation";
import { z } from "zod";

export const dynamic = "force-dynamic";

const onboardingCreateSchema = z.object({
  name: z.string().min(1).max(200),
  address: z.string().min(1).max(300),
  city: z.string().min(1).max(100),
  district: z.string().max(100).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  openHours: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
  description: z.string().max(2000).optional(),
  brand: z.string().max(50).optional(),
});

const onboardingUpdateSchema = z.object({
  id: z.string().min(1),
  status: z.string().optional(),
  notes: z.string().max(2000).optional(),
  inspectionReport: z.string().max(5000).optional(),
  slotCount: z.number().int().min(1).optional(),
  connectorTypes: z.string().max(200).optional(),
  tariffId: z.string().optional(),
});

// GET: List all onboarding stations
export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") as OnboardingStatus | null;

  // Onboarding data is stored in station.status field
  // Stations with status != "ACTIVE" are in onboarding process
  const where: Prisma.StationWhereInput = {};
  if (status) {
    where.status = status;
  } else {
    // Show all non-active stations (in onboarding)
    where.status = { not: "ACTIVE" };
  }

  const stations = await prisma.station.findMany({
    where,
    include: { slots: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    stations: stations.map((s) => ({
      id: s.id,
      name: s.name,
      address: s.address,
      city: s.city,
      status: s.status,
      slotCount: s.slots.length,
      createdAt: s.createdAt,
    })),
    total: stations.length,
  });
}

// POST: Create new onboarding station
export const POST = safeRoute(async (req: NextRequest) => {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const data = await parseOrThrow(req, onboardingCreateSchema);

  // Validate DRAFT step
  const validation = validateOnboardingStep("DRAFT", data);
  if (!validation.valid) {
    return NextResponse.json(
      { error: "Thiếu thông tin bắt buộc", missing: validation.missing },
      { status: 400 }
    );
  }

  const station = await prisma.station.create({
    data: {
      ...data,
      status: "DRAFT",
      brand: data.brand || "V-GREEN",
    },
  });

  return NextResponse.json(station, { status: 201 });
});

// PUT: Update onboarding status (advance workflow)
export async function PUT(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const body = await req.json();
  const { id, status: newStatus, notes, ...rest } = body;

  if (!id || !newStatus) {
    return NextResponse.json({ error: "Missing id or status" }, { status: 400 });
  }

  const station = await prisma.station.findUnique({ where: { id } });
  if (!station) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  // Check allowed transition
  const allowed = getAllowedTransitions(station.status as OnboardingStatus);
  if (!allowed.includes(newStatus as OnboardingStatus)) {
    return NextResponse.json(
      { error: `Không thể chuyển từ ${station.status} sang ${newStatus}`, allowed },
      { status: 400 }
    );
  }

  // Validate step data
  const validation = validateOnboardingStep(newStatus as OnboardingStatus, rest);
  if (!validation.valid) {
    return NextResponse.json(
      { error: "Thiếu thông tin cho bước này", missing: validation.missing },
      { status: 400 }
    );
  }

  const updated = await prisma.station.update({
    where: { id },
    data: { status: newStatus, ...rest },
  });

  return NextResponse.json({
    station: updated,
    transition: `${station.status} → ${newStatus}`,
    nextStep: getNextStatus(newStatus as OnboardingStatus),
  });
}
