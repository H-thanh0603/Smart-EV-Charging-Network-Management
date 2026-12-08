// Web Push helper using web-push library
// VAPID keys generated once via: npx web-push generate-vapid-keys
// Private key KHÔNG có fallback hardcode — đọc từ .env ngay lúc gửi.
import { logger } from "./logger";

export const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC || "";
export const VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:admin@evcharge.com";

export interface PushSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function sendPush(subscription: PushSubscriptionInput, payload: Record<string, unknown>) {
  try {
    const privateKey = process.env.VAPID_PRIVATE;
    if (!privateKey) throw new Error("VAPID_PRIVATE chưa cấu hình trong .env");
    const webpush = await import("web-push");
    webpush.default.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, privateKey);
    await webpush.default.sendNotification(
      { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
      JSON.stringify(payload)
    );
    return true;
  } catch (e: unknown) {
    logger.error({ err: e instanceof Error ? e.message : String(e) }, "push send failed");
    return false;
  }
}
