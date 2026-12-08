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
  status: z.enum([
    "DRAFT",
    "PENDING_REVIEW",
    "UNDER_INSPECTION",
    "CONFIGURING",
    "TESTING",
    "ACTIVE",
    "REJECTED",
    "SUSPENDED",
    "DEACTIVATED",
  ]),
  name: z.string().min(1).max(200).optional(),
  address: z.string().min(1).max(300).optional(),
  city: z.string().min(1).max(100).optional(),
  district: z.string().max(100).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  openHours: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
  description: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
  inspectionReport: z.string().max(5000).optional(),
  slotCount: z.number().int().min(1).optional(),
  connectorTypes: z.string().max(200).optional(),
  tariffId: z.string().optional(),
  testSessionId: z.string().optional(),
  ownerName: z.string().max(200).optional(),
  businessLicense: z.string().max(200).optional(),
  safetyCert: z.string().max(200).optional(),
  electricalCert: z.string().max(200).optional(),
  checklistPassed: z.boolean().optional(),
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
export const PUT = safeRoute(async (req: NextRequest) => {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const body = await parseOrThrow(req, onboardingUpdateSchema);
  const { id, status: newStatus, name, address, city, district, lat, lng, openHours, phone, description } = body;

  const station = await prisma.station.findUnique({ where: { id } });
  if (!station) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  // Check allowed transition
  const allowed = getAllowedTransitions(station.status as OnboardingStatus);
  if (!allowed.includes(newStatus)) {
    return NextResponse.json(
      { error: `Không thể chuyển từ ${station.status} sang ${newStatus}`, allowed },
      { status: 400 }
    );
  }

  // Validate step data (whitelisted fields + existing station data)
  const stepData: Record<string, unknown> = {
    name: name ?? station.name,
    address: address ?? station.address,
    city: city ?? station.city,
    ...body,
  };
  const validation = validateOnboardingStep(newStatus, stepData);
  if (!validation.valid) {
    return NextResponse.json(
      { error: "Thiếu thông tin cho bước này", missing: validation.missing },
      { status: 400 }
    );
  }

  // Whitelist writable Station columns — never spread arbitrary body fields into Prisma
  const stationUpdate: Prisma.StationUpdateInput = { status: newStatus };
  if (name !== undefined) stationUpdate.name = name;
  if (address !== undefined) stationUpdate.address = address;
  if (city !== undefined) stationUpdate.city = city;
  if (district !== undefined) stationUpdate.district = district;
  if (lat !== undefined) stationUpdate.lat = lat;
  if (lng !== undefined) stationUpdate.lng = lng;
  if (openHours !== undefined) stationUpdate.openHours = openHours;
  if (phone !== undefined) stationUpdate.phone = phone;
  if (description !== undefined) stationUpdate.description = description;

  const updated = await prisma.station.update({
    where: { id },
    data: stationUpdate,
  });

  return NextResponse.json({
    station: updated,
    transition: `${station.status} → ${newStatus}`,
    nextStep: getNextStatus(newStatus),
  });
});
