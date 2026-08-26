import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { VAPID_PUBLIC } from "@/lib/push";
import { z } from "zod";
import { parseOrThrow, safeRoute, pushSubscriptionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ vapidPublicKey: VAPID_PUBLIC });
}

export const POST = safeRoute(async (req: NextRequest) => {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { subscription } = await parseOrThrow(req, pushSubscriptionSchema);

  const userAgent = req.headers.get("user-agent") || "";
  // Hijack guard: endpoint đã thuộc user khác thì không cho cướp
  const existing = await prisma.pushSubscription.findUnique({ where: { endpoint: subscription.endpoint }, select: { userId: true } });
  if (existing && existing.userId !== u.id) {
    return NextResponse.json({ error: "Subscription khác chủ sở hữu" }, { status: 403 });
  }
  await prisma.pushSubscription.upsert({
    where: { endpoint: subscription.endpoint },
    update: { userId: u.id, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth, userAgent },
    create: {
      userId: u.id,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      userAgent
    }
  });
  return NextResponse.json({ success: true });
});

export const DELETE = safeRoute(async (req: NextRequest) => {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { endpoint } = await parseOrThrow(req, z.object({ endpoint: z.string().min(1) }));
  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: u.id } });
  return NextResponse.json({ success: true });
});
