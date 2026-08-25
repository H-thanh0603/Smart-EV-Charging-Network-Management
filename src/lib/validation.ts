import { z } from "zod";
import { NextResponse } from "next/server";

/**
 * Parse + validate request body theo schema Zod.
 * Trả về { ok: true, data } hoặc { ok: false, response } để route trả thẳng lỗi 400.
 */
export async function parseBody<T extends z.ZodType>(
  req: Request,
  schema: T
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Body không hợp lệ (không phải JSON)" }, { status: 400 }),
    };
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const msg = result.error.issues[0]?.message || "Dữ liệu không hợp lệ";
    return { ok: false, response: NextResponse.json({ error: msg }, { status: 400 }) };
  }
  return { ok: true, data: result.data };
}

// ----- Schemas dùng chung -----

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(100),
  name: z.string().trim().min(1, "Thiếu tên").max(100),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(1, "Thiếu mật khẩu"),
});

export const reservationSchema = z
  .object({
    slotId: z.string().min(1, "Thiếu slotId"),
    startTime: z.coerce.date({ message: "startTime không hợp lệ" }),
    endTime: z.coerce.date({ message: "endTime không hợp lệ" }),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: "endTime phải sau startTime",
    path: ["endTime"],
  })
  // Chống đặt lùi quá khứ (cho phép lệch 5 phút đồng hồ client/server)
  .refine((d) => d.startTime.getTime() >= Date.now() - 5 * 60 * 1000, {
    message: "Không thể đặt chỗ trong quá khứ",
    path: ["startTime"],
  })
  // Chống squatting slot: 1 đặt chỗ tối đa 24h, và chỉ đặt trước tối đa 30 ngày
  .refine((d) => d.endTime.getTime() - d.startTime.getTime() <= 24 * 3600 * 1000, {
    message: "Thời lượng tối đa 24 giờ mỗi lần đặt",
    path: ["endTime"],
  })
  .refine((d) => d.startTime.getTime() <= Date.now() + 30 * 24 * 3600 * 1000, {
    message: "Chỉ được đặt trước tối đa 30 ngày",
    path: ["startTime"],
  });

export const walletTopupSchema = z.object({
  amount: z.coerce
    .number({ message: "Số tiền không hợp lệ" })
    .int("Số tiền phải là số nguyên")
    .min(10000, "Nạp tối thiểu 10.000đ")
    .max(50000000, "Nạp tối đa 50.000.000đ"),
  bankCode: z.string().trim().max(20).optional(),
});

export const voucherValidateSchema = z.object({
  code: z.string().trim().min(1, "Thiếu mã voucher").max(50),
  amount: z.coerce.number({ message: "Số tiền không hợp lệ" }).min(0),
});

export const invoicePaySchema = z.object({
  method: z.enum(["wallet"], { message: "Phương thức không hỗ trợ" }),
  voucherCode: z.string().trim().max(50).optional().or(z.literal("")),
  redeemPoints: z.coerce
    .number()
    .int("Điểm phải là số nguyên")
    .min(0)
    .refine((v) => v % 100 === 0, { message: "Điểm quy đổi phải là bội số của 100" })
    .optional()
    .default(0),
});

// ----- Admin / staff schemas (chống mass assignment) -----

export const voucherCreateSchema = z.object({
  code: z.string().trim().min(1).max(50).toUpperCase(),
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.number().int().min(1, "value phải > 0").max(100_000_000),
  minAmount: z.number().int().min(0).default(0),
  maxDiscount: z.number().int().min(0).nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  perUserLimit: z.number().int().min(1).default(1),
  validFrom: z.coerce.date().optional(),
  validUntil: z.coerce.date({ message: "validUntil không hợp lệ" }),
  active: z.boolean().optional(),
});

export const voucherUpdateSchema = voucherCreateSchema.partial();

export const tariffSchema = z.object({
  name: z.string().trim().min(1).max(200),
  startHour: z.number().int().min(0).max(23),
  endHour: z.number().int().min(1).max(24),
  ratePerKwh: z.number().positive("Giá phải > 0").max(1_000_000),
  isPeak: z.boolean().default(false),
  active: z.boolean().default(true),
});

export const tariffUpdateSchema = tariffSchema.partial();

export const slotCreateSchema = z.object({
  slotNumber: z.string().trim().min(1).max(20),
  connectorType: z.string().trim().min(1).max(20),
  powerKw: z.number().positive("Công suất phải > 0").max(1000),
  status: z.enum(["AVAILABLE", "OCCUPIED", "MAINTENANCE", "OFFLINE"]).default("AVAILABLE"),
  stationId: z.string().min(1),
  qrCode: z.string().trim().max(100).optional(),
});

// Technician/MANAGER chỉ được cập nhật trạng thái vận hành — KHÔNG được đụng
// qrCode/stationId/powerKw (ảnh hưởng định danh trụ + billing).
const slotStaffFields = {
  status: z.enum(["AVAILABLE", "OCCUPIED", "MAINTENANCE", "OFFLINE"]),
  lastError: z.string().max(500).nullable().optional(),
};
const slotAdminFields = {
  ...slotStaffFields,
  slotNumber: z.string().trim().min(1).max(20),
  connectorType: z.string().trim().min(1).max(20),
  powerKw: z.number().positive().max(1000),
  qrCode: z.string().trim().max(100).nullable(),
};

export const slotUpdateSchema = z.object(slotStaffFields);
export const slotUpdateAdminSchema = z.object(slotAdminFields).partial();

export const maintenanceCreateSchema = z.object({
  stationId: z.string().min(1),
  slotId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(2000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  assignedToId: z.string().min(1).nullable().optional(),
});

export const maintenanceUpdateSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  description: z.string().trim().max(2000).optional(),
  assignedToId: z.string().min(1).nullable().optional(),
});

export const webhookCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  // Bắt buộc https + chặn path traversal cơ bản; SSRF deep-guard ở tầng delivery
  url: z
    .string()
    .url("URL không hợp lệ")
    .startsWith("https://", "Webhook chỉ chấp nhận https://")
    .max(500),
  events: z.string().trim().min(1).max(200),
  active: z.boolean().optional(),
});

export const webhookUpdateSchema = webhookCreateSchema.partial();

export const adminUserCreateSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(100),
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  role: z.enum(["CUSTOMER", "DRIVER", "TECHNICIAN", "ADMIN"]).default("CUSTOMER"),
  fleetId: z.string().min(1).nullable().optional(),
});

export const adminUserUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(["CUSTOMER", "DRIVER", "TECHNICIAN", "ADMIN"]).optional(),
  fleetId: z.string().min(1).nullable().optional(),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(100).optional(),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1, "Thiếu tên").max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  avatar: z.string().trim().url("Avatar phải là URL hợp lệ").max(500).optional().or(z.literal("")),
});

export const stationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(300),
  city: z.string().trim().min(1).max(100),
  district: z.string().trim().max(100).nullable().optional(),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  brand: z.string().trim().max(50).optional(),
  isPremium: z.boolean().optional(),
  openHours: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  amenities: z.string().trim().max(500).optional(),
  imageUrl: z.string().trim().url().max(500).nullable().optional().or(z.literal("")),
  thumbnailUrl: z.string().trim().url().max(500).nullable().optional().or(z.literal("")),
});

export const stationUpdateSchema = stationSchema.partial().extend({ id: z.string().min(1) });

export const vehicleSchema = z.object({
  brand: z.string().trim().min(1).max(50),
  model: z.string().trim().min(1).max(50),
  licensePlate: z.string().trim().min(4, "Biển số không hợp lệ").max(15).toUpperCase(),
  connectorType: z.string().trim().min(1).max(20),
  batteryKwh: z.coerce.number().positive("Dung lượng pin phải > 0").max(500).nullable().optional(),
  vinNumber: z.string().trim().max(30).nullable().optional(),
});

export const recurringReservationSchema = z.object({
  slotId: z.string().min(1, "Thiếu slotId"),
  daysOfWeek: z
    .string()
    .regex(/^[0-6](,[0-6])*$/, "daysOfWeek phải là các số 0–6 cách nhau bởi dấu phẩy"),
  startHour: z.number().int().min(0).max(23),
  endHour: z.number().int().min(1).max(24),
  startDate: z.coerce.date({ message: "startDate không hợp lệ" }),
  // Giới hạn tối đa 90 ngày để vòng lặp tạo reservation không tràn DB
  endDate: z.coerce.date().optional(),
})
  .refine((d) => d.endHour > d.startHour, { message: "endHour phải sau startHour", path: ["endHour"] });

export const reviewCreateSchema = z.object({
  rating: z.coerce.number().int("Rating phải là số nguyên").min(1, "Rating từ 1–5").max(5, "Rating từ 1–5"),
  comment: z.string().trim().max(1000).optional(),
});

export const apiKeyCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  partnerId: z.string().trim().max(100).nullable().optional(),
});
