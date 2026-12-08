import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { existsSync } from "fs";

// tsx chạy seed trực tiếp không tự load .env như Prisma CLI
if (existsSync(".env")) process.loadEnvFile(".env");

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter } as any);

async function main() {
  const pw = await bcrypt.hash("123456", 10);

  // ── FLEETS ──
  const xanhSM = await prisma.fleet.upsert({
    where: { code: "XANHSM" }, update: {},
    create: { code: "XANHSM", name: "Xanh SM (GSM)", contact: "Phòng vận hành", phone: "1900 2088", email: "fleet@xanhsm.com", discountRate: 15, vehicleCount: 0, walletShared: true }
  });
  const lazada = await prisma.fleet.upsert({
    where: { code: "LAZADA-EV" }, update: {},
    create: { code: "LAZADA-EV", name: "Lazada Logistics EV", contact: "Logistics Manager", phone: "1900 6868", discountRate: 10, vehicleCount: 0, walletShared: false }
  });

  // ── USERS ──
  await prisma.user.upsert({ where: { email: "admin@evcharge.com" }, update: {}, create: { email: "admin@evcharge.com", password: pw, avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=admin&backgroundColor=b6e3f4", name: "Admin V-GREEN", role: "ADMIN", emailVerified: true } });
  const customer = await prisma.user.upsert({ where: { email: "customer@evcharge.com" }, update: {}, create: { email: "customer@evcharge.com", password: pw, avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=NguyenVanA&backgroundColor=c0aede", name: "Nguyen Van A", phone: "0901234567", role: "CUSTOMER", loyaltyPoints: 350, loyaltyTier: "BRONZE", emailVerified: true } });
  const vip = await prisma.user.upsert({ where: { email: "vip@evcharge.com" }, update: {}, create: { email: "vip@evcharge.com", password: pw, avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=TranThiVip&backgroundColor=ffd5dc", name: "Tran Thi Vip", phone: "0908889999", role: "CUSTOMER", loyaltyPoints: 2500, loyaltyTier: "GOLD", emailVerified: true } });
  const driver1 = await prisma.user.upsert({
    where: { email: "driver@xanhsm.com" }, update: {},
    create: { email: "driver@xanhsm.com", password: pw, avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=LeVanTai&backgroundColor=d1d4f9", name: "Le Van Tai (Xanh SM)", phone: "0911223344", role: "DRIVER", loyaltyPoints: 5800, loyaltyTier: "PLATINUM", fleetId: xanhSM.id, emailVerified: true }
  });
  const driver2 = await prisma.user.upsert({
    where: { email: "driver2@xanhsm.com" }, update: {},
    create: { email: "driver2@xanhsm.com", password: pw, avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=PhamQuocHung&backgroundColor=ffdfbf", name: "Pham Quoc Hung (Xanh SM)", phone: "0922334455", role: "DRIVER", loyaltyPoints: 3200, loyaltyTier: "GOLD", fleetId: xanhSM.id, emailVerified: true }
  });
  await prisma.user.upsert({ where: { email: "tech@evcharge.com" }, update: {}, create: { email: "tech@evcharge.com", password: pw, avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=TranThiB&backgroundColor=fde68a", name: "Tran Thi B", phone: "0907654321", role: "TECHNICIAN", emailVerified: true } });
  await prisma.user.upsert({ where: { email: "tech2@evcharge.com" }, update: {}, create: { email: "tech2@evcharge.com", password: pw, avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=LeVanC&backgroundColor=fecaca", name: "Le Van C", phone: "0903334444", role: "TECHNICIAN", emailVerified: true } });

  // ── VEHICLES ──
  const vehicleData = [
    { userId: customer.id, brand: "VinFast", model: "VF e34", licensePlate: "51K-12345", connectorType: "CCS2", batteryKwh: 42 },
    { userId: vip.id, brand: "VinFast", model: "VF 8 Plus", licensePlate: "51A-99999", connectorType: "CCS2", batteryKwh: 87.7 },
    { userId: driver1.id, fleetId: xanhSM.id, brand: "VinFast", model: "VF 5 Plus", licensePlate: "50H-11111", connectorType: "CCS2", batteryKwh: 37.2 },
    { userId: driver2.id, fleetId: xanhSM.id, brand: "VinFast", model: "VF e34", licensePlate: "50H-22222", connectorType: "CCS2", batteryKwh: 42 },
  ];
  for (const v of vehicleData) {
    const exists = await prisma.vehicle.findUnique({ where: { licensePlate: v.licensePlate } }).catch(() => null);
    if (!exists) await prisma.vehicle.create({ data: v });
  }
  await prisma.fleet.update({ where: { id: xanhSM.id }, data: { vehicleCount: 2 } });

  // ── TARIFFS - V-GREEN realistic pricing ──
  const tariffData = [
    { name: "Đêm thấp điểm (22-6h)", startHour: 22, endHour: 24, ratePerKwh: 2570, isPeak: false },
    { name: "Đêm thấp điểm (0-6h)", startHour: 0, endHour: 6, ratePerKwh: 2570, isPeak: false },
    { name: "Sáng thường", startHour: 6, endHour: 9, ratePerKwh: 3210, isPeak: false },
    { name: "Sáng cao điểm", startHour: 9, endHour: 11, ratePerKwh: 4580, isPeak: true },
    { name: "Trưa thường", startHour: 11, endHour: 17, ratePerKwh: 3210, isPeak: false },
    { name: "Tối cao điểm", startHour: 17, endHour: 22, ratePerKwh: 4580, isPeak: true },
  ];
  for (const t of tariffData) {
    const exists = await prisma.tariff.findFirst({ where: { name: t.name } });
    if (!exists) await prisma.tariff.create({ data: t });
  }

  // ── STATIONS - V-GREEN HCM + Hanoi ──
  const stationData = [
    { name: "V-GREEN Vincom Đồng Khởi", address: "72 Lê Thánh Tôn, Bến Nghé", city: "Hồ Chí Minh", district: "Quận 1", lat: 10.7765, lng: 106.7019, brand: "V-GREEN", isPremium: true, openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1647500666543-d5ddd6f8ec40?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1647500666543-d5ddd6f8ec40?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,security,vip-lounge",
      description: "Trạm cao cấp tại trung tâm Q.1, có VIP lounge, 4 trụ sạc nhanh CCS2 150kW, sạc 80% trong 30 phút." },
    { name: "V-GREEN Landmark 81", address: "208 Nguyễn Hữu Cảnh", city: "Hồ Chí Minh", district: "Bình Thạnh", lat: 10.7949, lng: 106.7218, brand: "V-GREEN", isPremium: true, openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,security,vip-lounge,view",
      description: "Trạm flagship tại toà nhà cao nhất Việt Nam, view sông Sài Gòn, có cafe và food court." },
    { name: "V-GREEN Aeon Bình Tân", address: "1 Đường số 17A, KP11", city: "Hồ Chí Minh", district: "Bình Tân", lat: 10.7421, lng: 106.6147, brand: "V-GREEN", openHours: "06:00 - 23:00",
      imageUrl: "https://images.unsplash.com/photo-1633699300063-b40c1e9d4ad3?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1633699300063-b40c1e9d4ad3?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping",
      description: "Trạm sạc trong khuôn viên Aeon Mall Bình Tân, tích hợp thẻ thành viên Aeon." },
    { name: "V-GREEN Vincom Mega Mall Thảo Điền", address: "159 XL Hà Nội", city: "Hồ Chí Minh", district: "Thủ Đức", lat: 10.8025, lng: 106.7421, brand: "V-GREEN", openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1697204579729-8d52d9f7dbf0?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1697204579729-8d52d9f7dbf0?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,kids-area",
      description: "Khu Thảo Điền sang trọng, cộng đồng nước ngoài đông. Khu vui chơi trẻ em ngay cạnh." },
    { name: "V-GREEN Lotte Mart Quận 7", address: "469 Nguyễn Hữu Thọ", city: "Hồ Chí Minh", district: "Quận 7", lat: 10.7321, lng: 106.7019, brand: "V-GREEN", openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1683009427666-340595e57e43?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1683009427666-340595e57e43?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,supermarket",
      description: "Kết hợp siêu thị Lotte Mart, có khu nghỉ ngơi cho tài xế Xanh SM giữa ca." },
    { name: "V-GREEN Aeon Mall Tân Phú", address: "30 Bờ Bao Tân Thắng", city: "Hồ Chí Minh", district: "Tân Phú", lat: 10.8014, lng: 106.6207, brand: "V-GREEN", openHours: "06:00 - 23:00",
      imageUrl: "https://images.unsplash.com/photo-1593941707874-ef25b8b4a92b?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1593941707874-ef25b8b4a92b?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,food-court",
      description: "Aeon Tân Phú, food court rộng. Sạc kết hợp ăn trưa hoặc shopping." },
    { name: "V-GREEN Crescent Mall Q7", address: "101 Tôn Dật Tiên", city: "Hồ Chí Minh", district: "Quận 7", lat: 10.7286, lng: 106.7187, brand: "V-GREEN", openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1620553967829-cebd9b32f9e1?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1620553967829-cebd9b32f9e1?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,view",
      description: "Crescent Mall Phú Mỹ Hưng, hồ Bán Nguyệt cạnh bên rất đẹp." },
    { name: "V-GREEN Vincom Lê Văn Việt", address: "Lê Văn Việt, P.Hiệp Phú", city: "Hồ Chí Minh", district: "Thủ Đức", lat: 10.8482, lng: 106.7795, brand: "V-GREEN", openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1647500666543-d5ddd6f8ec40?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1647500666543-d5ddd6f8ec40?w=400&q=80",
      amenities: "wifi,toilet,parking,shopping",
      description: "Thủ Đức, gần ĐH FPT, ĐH Sư Phạm Kỹ Thuật. Đông sinh viên thuê xe điện." },
    { name: "ChargePlus Cộng Hòa", address: "33 Cộng Hòa, P.4", city: "Hồ Chí Minh", district: "Tân Bình", lat: 10.8013, lng: 106.6494, brand: "ChargePlus", openHours: "06:00 - 22:00",
      imageUrl: "https://images.unsplash.com/photo-1633699300063-b40c1e9d4ad3?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1633699300063-b40c1e9d4ad3?w=400&q=80",
      amenities: "wifi,toilet,parking",
      description: "Trạm đối tác ChargePlus, đa connector (CCS2/CHAdeMO/Type 2/GB-T). Phù hợp Tesla, BYD, Nissan." },
    { name: "EVOne Phú Mỹ Hưng", address: "1 Tôn Dật Tiên", city: "Hồ Chí Minh", district: "Quận 7", lat: 10.7240, lng: 106.7204, brand: "EVOne", openHours: "06:00 - 22:00",
      imageUrl: "https://images.unsplash.com/photo-1683009427666-340595e57e43?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1683009427666-340595e57e43?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking",
      description: "Đối tác EVOne, hỗ trợ tất cả chuẩn sạc, kèm cafe Highlands." },
    { name: "V-GREEN Vincom Bà Triệu", address: "191 Bà Triệu", city: "Hà Nội", district: "Hai Bà Trưng", lat: 21.0103, lng: 105.8487, brand: "V-GREEN", openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,vip-lounge",
      description: "Trạm flagship Hà Nội, ngay trung tâm. VIP lounge và 6 trụ sạc nhanh." },
    { name: "V-GREEN Royal City", address: "72A Nguyễn Trãi", city: "Hà Nội", district: "Thanh Xuân", lat: 21.0029, lng: 105.8156, brand: "V-GREEN", openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1697204579729-8d52d9f7dbf0?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1697204579729-8d52d9f7dbf0?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,food-court",
      description: "Royal City TTTM ngầm, sạc khi xem phim hoặc ăn uống. Trượt băng và bowling cạnh." },
    { name: "V-GREEN Vincom Plaza Cộng Hòa", address: "26-26B Cộng Hòa, P.4", city: "Hồ Chí Minh", district: "Tân Bình", lat: 10.8009, lng: 106.6447, brand: "V-GREEN", openHours: "06:00 - 23:00",
      imageUrl: "https://images.unsplash.com/photo-1647500666543-d5ddd6f8ec40?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1647500666543-d5ddd6f8ec40?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping",
      description: "Vincom Plaza Cộng Hòa, gần sân bay Tân Sơn Nhất. Tài xế Xanh SM/Be hay sạc giữa ca." },
    { name: "V-GREEN Saigon Centre Q1", address: "65 Lê Lợi, Bến Nghé", city: "Hồ Chí Minh", district: "Quận 1", lat: 10.7728, lng: 106.7000, brand: "V-GREEN", isPremium: true, openHours: "24/7",
      imageUrl: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,vip-lounge",
      description: "Trung tâm Saigon Centre cao cấp, gần phố đi bộ Nguyễn Huệ. Có Takashimaya, Starbucks, food court Q.1." },
    { name: "V-GREEN Vincom Đồng Khởi (Tầng B2)", address: "70-72 Lê Thánh Tôn", city: "Hồ Chí Minh", district: "Quận 1", lat: 10.7770, lng: 106.7022, brand: "V-GREEN", openHours: "07:00 - 22:30",
      imageUrl: "https://images.unsplash.com/photo-1697204579729-8d52d9f7dbf0?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1697204579729-8d52d9f7dbf0?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping",
      description: "Khu hầm B2 Vincom Đồng Khởi, 12 trụ sạc nhanh CCS2. Đăng ký sạc qua app VinFast." },
    { name: "V-GREEN GigaMall Phạm Văn Đồng", address: "240-242 Phạm Văn Đồng", city: "Hồ Chí Minh", district: "Thủ Đức", lat: 10.8478, lng: 106.7173, brand: "V-GREEN", openHours: "06:00 - 23:00",
      imageUrl: "https://images.unsplash.com/photo-1683009427666-340595e57e43?w=800&q=80",
      thumbnailUrl: "https://images.unsplash.com/photo-1683009427666-340595e57e43?w=400&q=80",
      amenities: "wifi,toilet,cafe,parking,shopping,food-court",
      description: "GigaMall TTTM lớn nhất Thủ Đức. Khu Phạm Văn Đồng đông cư dân, tài xế Xanh SM thường ghé." },
  ];

  // V-GREEN ưu tiên CCS2 + Type 2 (cho VinFast). Trạm khác có thêm CHAdeMO + GB/T
  const vgreenSlots = [
    { type: "CCS2", power: 60 },  { type: "CCS2", power: 60 },
    { type: "CCS2", power: 150 }, { type: "CCS2", power: 150 },
    { type: "Type2", power: 22 }, { type: "Type2", power: 22 },
    { type: "Type2", power: 7 },  { type: "Type2", power: 7 },
  ];
  const otherSlots = [
    { type: "CCS2", power: 60 },    { type: "CHAdeMO", power: 50 },
    { type: "Type2", power: 22 },   { type: "GB/T", power: 60 },
    { type: "Type2", power: 7 },    { type: "CCS2", power: 100 },
  ];

  for (const sd of stationData) {
    const station = await prisma.station.upsert({
      where: { id: sd.name }, update: {},
      create: { id: sd.name, ...sd, phone: "1900 232389" }
    });
    const slots = sd.brand === "V-GREEN" ? vgreenSlots : otherSlots;
    for (let i = 0; i < slots.length; i++) {
      const slotId = `${station.id}-slot-${i+1}`;
      const slotNum = `${String.fromCharCode(65 + Math.floor(i/2))}${(i%2)+1}`;
      const status = i < slots.length - 2 ? "AVAILABLE" : i === slots.length - 2 ? "OCCUPIED" : "MAINTENANCE";
      await prisma.slot.upsert({
        where: { id: slotId }, update: {},
        create: {
          id: slotId, slotNumber: slotNum, connectorType: slots[i].type, powerKw: slots[i].power, stationId: station.id,
          qrCode: `EV-${station.id.replace(/[^a-zA-Z0-9]/g, "")}-${slotNum}`, status
        }
      });
    }
  }

  // ── VOUCHERS - Việt Nam style ──
  const today = new Date();
  const next30 = new Date(today.getTime() + 30 * 86400000);
  const next7 = new Date(today.getTime() + 7 * 86400000);
  const next90 = new Date(today.getTime() + 90 * 86400000);
  const voucherData = [
    { code: "WELCOME50", name: "Chào mừng tài khoản mới", description: "Giảm 50% hoá đơn đầu tiên (tối đa 50K)", type: "PERCENT", value: 50, minAmount: 0, maxDiscount: 50000, usageLimit: 1000, perUserLimit: 1, validFrom: today, validUntil: next90 },
    { code: "VINFAST10", name: "VinFast Day - Giảm 10%", description: "Áp dụng cho xe VinFast", type: "PERCENT", value: 10, minAmount: 50000, maxDiscount: 30000, usageLimit: 500, perUserLimit: 3, validFrom: today, validUntil: next30 },
    { code: "XANHSM20", name: "Xanh SM Driver - Giảm 20%", description: "Ưu đãi tài xế Xanh SM (đã có 15% fleet)", type: "PERCENT", value: 5, minAmount: 0, maxDiscount: 50000, perUserLimit: 30, validFrom: today, validUntil: next30 },
    { code: "FREE20K", name: "Tặng 20.000 ₫", description: "Áp dụng cho đơn từ 100K", type: "FIXED", value: 20000, minAmount: 100000, perUserLimit: 5, validFrom: today, validUntil: next30 },
    { code: "PEAK15", name: "Giờ cao điểm - Giảm 15%", description: "Sạc giờ cao điểm vẫn rẻ", type: "PERCENT", value: 15, minAmount: 0, maxDiscount: 100000, usageLimit: 200, perUserLimit: 2, validFrom: today, validUntil: next7 },
    { code: "PLATINUM100K", name: "Platinum - Tặng 100K", description: "Voucher exclusive hạng Platinum", type: "FIXED", value: 100000, minAmount: 200000, usageLimit: 50, perUserLimit: 1, validFrom: today, validUntil: next90 },
  ] as const;
  for (const v of voucherData) {
    const exists = await prisma.voucher.findUnique({ where: { code: v.code } });
    if (!exists) await prisma.voucher.create({ data: v });
  }

  // ── REVIEWS ──
  const station1 = await prisma.station.findFirst({ where: { id: "V-GREEN Vincom Đồng Khởi" } });
  if (station1 && customer && vip && driver1) {
    await prisma.review.upsert({
      where: { userId_stationId: { userId: customer.id, stationId: station1.id } }, update: {},
      create: { userId: customer.id, stationId: station1.id, rating: 5, comment: "Trạm V-GREEN xịn xò! Sạc nhanh CCS2 150kW, sạc 80% trong 30 phút.", verified: true }
    });
    await prisma.review.upsert({
      where: { userId_stationId: { userId: vip.id, stationId: station1.id } }, update: {},
      create: { userId: vip.id, stationId: station1.id, rating: 4, comment: "Vị trí ngay trung tâm, gần Vincom rất tiện. Giá hơi cao giờ cao điểm.", verified: true }
    });
    await prisma.review.upsert({
      where: { userId_stationId: { userId: driver1.id, stationId: station1.id } }, update: {},
      create: { userId: driver1.id, stationId: station1.id, rating: 5, comment: "Tài Xanh SM hay sạc ở đây. Có Lounge riêng cho tài xế, rất tâm lý.", verified: true }
    });
    const all = await prisma.review.findMany({ where: { stationId: station1.id } });
    const avg = all.reduce((s, r) => s + r.rating, 0) / all.length;
    await prisma.station.update({ where: { id: station1.id }, data: { rating: avg, reviewCount: all.length } });
  }

  // ── WALLETS ──
  if (customer) await prisma.wallet.upsert({ where: { userId: customer.id }, update: {}, create: { userId: customer.id, balance: 500000 } });
  if (vip) await prisma.wallet.upsert({ where: { userId: vip.id }, update: {}, create: { userId: vip.id, balance: 2000000 } });
  if (driver1) await prisma.wallet.upsert({ where: { userId: driver1.id }, update: {}, create: { userId: driver1.id, balance: 800000 } });
  if (driver2) await prisma.wallet.upsert({ where: { userId: driver2.id }, update: {}, create: { userId: driver2.id, balance: 600000 } });

  // ── SAMPLE CHARGING SESSIONS + INVOICES (history) ──
  const slot1 = await prisma.slot.findUnique({ where: { id: "V-GREEN Vincom Đồng Khởi-slot-1" } });
  const slot2 = await prisma.slot.findUnique({ where: { id: "V-GREEN Landmark 81-slot-2" } });
  const slot3 = await prisma.slot.findUnique({ where: { id: "V-GREEN Aeon Bình Tân-slot-3" } });

  const usersWithSlots = [
    { user: customer, slot: slot1, daysAgo: 1, energyKwh: 32.5, hourStart: 14 },
    { user: customer, slot: slot2, daysAgo: 3, energyKwh: 28.2, hourStart: 10 },
    { user: customer, slot: slot3, daysAgo: 7, energyKwh: 35.8, hourStart: 19 },
    { user: vip, slot: slot1, daysAgo: 0, energyKwh: 45.0, hourStart: 11 },
    { user: vip, slot: slot2, daysAgo: 2, energyKwh: 52.3, hourStart: 16 },
    { user: vip, slot: slot1, daysAgo: 5, energyKwh: 38.7, hourStart: 9 },
    { user: driver1, slot: slot3, daysAgo: 0, energyKwh: 28.1, hourStart: 8 },
    { user: driver1, slot: slot2, daysAgo: 1, energyKwh: 32.4, hourStart: 13 },
    { user: driver1, slot: slot1, daysAgo: 2, energyKwh: 25.6, hourStart: 7 },
    { user: driver1, slot: slot3, daysAgo: 4, energyKwh: 30.2, hourStart: 18 },
    { user: driver2, slot: slot2, daysAgo: 0, energyKwh: 26.8, hourStart: 12 },
    { user: driver2, slot: slot3, daysAgo: 1, energyKwh: 22.4, hourStart: 17 },
  ];

  let invCount = 0;
  for (let i = 0; i < usersWithSlots.length; i++) {
    const { user, slot, daysAgo, energyKwh, hourStart } = usersWithSlots[i];
    if (!user || !slot) continue;
    const startTime = new Date();
    startTime.setDate(startTime.getDate() - daysAgo);
    startTime.setHours(hourStart, 0, 0, 0);
    const durationMs = (energyKwh / (slot.powerKw * 0.9)) * 3600000;
    const endTime = new Date(startTime.getTime() + durationMs);

    const ratePerKwh = (hourStart >= 9 && hourStart < 11) || (hourStart >= 17 && hourStart < 22) ? 4580 : (hourStart >= 22 || hourStart < 6) ? 2570 : 3210;
    const subtotal = Math.round(energyKwh * ratePerKwh);
    const userFull = await prisma.user.findUnique({ where: { id: user.id }, include: { fleet: true } });
    const fleetDiscRate = (userFull as any)?.fleet?.discountRate || 0;
    const discount = Math.round(subtotal * fleetDiscRate / 100);
    const amount = subtotal - discount;
    const points = Math.floor(amount / 10000);

    const sessionId = `seed-session-${i}`;
    const existing = await prisma.chargingSession.findUnique({ where: { id: sessionId } }).catch(() => null);
    if (existing) continue;

    const session = await prisma.chargingSession.create({
      data: { id: sessionId, userId: user.id, slotId: slot.id, startTime, endTime, energyKwh, status: "COMPLETED" }
    });
    await prisma.invoice.create({
      data: {
        sessionId: session.id, userId: user.id, energyKwh, subtotal, discount, amount,
        invoiceNo: `EV${Date.now().toString(36).toUpperCase()}${i}`,
        pointsEarned: points,
        status: i % 3 === 0 ? "UNPAID" : "PAID",
        paidAt: i % 3 === 0 ? null : endTime,
        paymentMethod: i % 3 === 0 ? null : "WALLET"
      }
    });
    invCount++;
  }
  console.log(`- Created ${invCount} sample sessions + invoices`);

  // ── MAINTENANCE TICKETS ──
  const tech1 = await prisma.user.findUnique({ where: { email: "tech@evcharge.com" } });
  const tech2 = await prisma.user.findUnique({ where: { email: "tech2@evcharge.com" } });
  const admin = await prisma.user.findUnique({ where: { email: "admin@evcharge.com" } });
  const stationLandmark = await prisma.station.findFirst({ where: { id: "V-GREEN Landmark 81" } });
  const stationAeon = await prisma.station.findFirst({ where: { id: "V-GREEN Aeon Bình Tân" } });
  const stationLotte = await prisma.station.findFirst({ where: { id: "V-GREEN Lotte Mart Quận 7" } });

  if (admin && tech1 && tech2 && stationLandmark && stationAeon && stationLotte) {
    const slotMaint1 = await prisma.slot.findFirst({ where: { stationId: stationAeon.id, status: "MAINTENANCE" } });
    const slotMaint2 = await prisma.slot.findFirst({ where: { stationId: stationLandmark.id, status: "MAINTENANCE" } });

    const tickets = [
      { stationId: stationAeon.id, slotId: slotMaint1?.id, title: "Trụ sạc A2 không nhận thẻ RFID", description: "Khách báo cáo trụ A2 không quét được thẻ thành viên Aeon. Cần kiểm tra đầu đọc RFID.", priority: "HIGH", status: "IN_PROGRESS", assignedToId: tech1.id },
      { stationId: stationLandmark.id, slotId: slotMaint2?.id, title: "Cáp sạc CCS2 bị nhiễu", description: "Trụ B3 báo lỗi communication error khi cắm CCS2. Đã thử 3 xe khác nhau đều bị.", priority: "CRITICAL", status: "OPEN", assignedToId: tech1.id },
      { stationId: stationLotte.id, title: "Đèn báo trạng thái mờ", description: "Đèn LED status của trạm sáng yếu, cần thay bóng LED 12V.", priority: "LOW", status: "OPEN", assignedToId: tech2.id },
      { stationId: stationAeon.id, title: "Vệ sinh định kỳ tháng", description: "Lau chùi cabin sạc, kiểm tra cáp, cập nhật firmware tháng 5/2026.", priority: "MEDIUM", status: "RESOLVED", assignedToId: tech2.id, resolvedAt: new Date(Date.now() - 86400000) },
      { stationId: stationLandmark.id, title: "Wifi gateway mất kết nối", description: "Trạm offline 30 phút từ 14:00. Đã reboot router. Cần monitor 24h.", priority: "HIGH", status: "RESOLVED", assignedToId: tech1.id, resolvedAt: new Date(Date.now() - 2 * 86400000) },
    ] as const;
    for (let i = 0; i < tickets.length; i++) {
      const exists = await prisma.maintenanceTicket.findFirst({ where: { title: tickets[i].title } });
      if (!exists) await prisma.maintenanceTicket.create({ data: { ...tickets[i], createdById: admin.id } });
    }
    console.log(`- Created 5 maintenance tickets`);
  }

  // ── PENDING RESERVATIONS ──
  const slotsForResv = await prisma.slot.findMany({ where: { status: "AVAILABLE" }, take: 5 });
  const reservationData = [
    { user: customer, hour: 1, duration: 1 },
    { user: vip, hour: 3, duration: 2 },
    { user: driver1, hour: 5, duration: 1 },
  ];
  let resvCount = 0;
  for (let i = 0; i < reservationData.length; i++) {
    const r = reservationData[i];
    if (!r.user || !slotsForResv[i]) continue;
    const startTime = new Date(Date.now() + r.hour * 3600000);
    const endTime = new Date(startTime.getTime() + r.duration * 3600000);
    const id = `seed-resv-${i}`;
    const exists = await prisma.reservation.findUnique({ where: { id } }).catch(() => null);
    if (exists) continue;
    await prisma.reservation.create({
      data: { id, userId: r.user.id, slotId: slotsForResv[i].id, startTime, endTime, status: "PENDING" }
    });
    resvCount++;
  }
  console.log(`- Created ${resvCount} pending reservations`);

  // ── NOTIFICATIONS ──
  const notifs = [
    { user: customer, title: "🎁 Voucher mới: WELCOME50", message: "Bạn được tặng voucher giảm 50% cho lần sạc đầu (tối đa 50K)", type: "INFO", link: "/vouchers" },
    { user: customer, title: "⏰ Sắp đến giờ sạc", message: "Còn 1 giờ trước lịch sạc tại V-GREEN Vincom Đồng Khởi", type: "INFO", link: "/reservations" },
    { user: vip, title: "⭐ Lên hạng GOLD", message: "Chúc mừng! Bạn đã đạt hạng GOLD với 2,500 điểm. Mở khoá VIP Lounge.", type: "SUCCESS", link: "/loyalty" },
    { user: driver1, title: "💰 Fleet discount", message: "Phiên sạc vừa rồi đã giảm 15% fleet Xanh SM (-3,500 ₫)", type: "SUCCESS", link: "/invoices" },
    { user: driver1, title: "🔋 Pin sắp đầy", message: "Xe 50H-11111 đang sạc tại V-GREEN Aeon Bình Tân, đã đạt 90%", type: "INFO", link: "/sessions" },
  ] as const;
  let notifCount = 0;
  for (const n of notifs) {
    if (!n.user) continue;
    const exists = await prisma.notification.findFirst({ where: { userId: n.user.id, title: n.title } });
    if (!exists) {
      await prisma.notification.create({ data: { userId: n.user.id, title: n.title, message: n.message, type: n.type, link: n.link, read: false } });
      notifCount++;
    }
  }
  console.log(`- Created ${notifCount} notifications`);

  // ══════════════════════════════════════════════════════════════
  // PHẦN MỞ RỘNG — dữ liệu thực tế bổ sung
  // ══════════════════════════════════════════════════════════════

  // ── USERS MỚI: đa dạng tier + role ──
  const newUsers = [
    { email: "nguyenvanb@gmail.com", name: "Nguyễn Văn B", phone: "0912345678", role: "CUSTOMER", loyaltyPoints: 820, loyaltyTier: "SILVER" },
    { email: "tranthic@gmail.com", name: "Trần Thị C", phone: "0923456789", role: "CUSTOMER", loyaltyPoints: 3100, loyaltyTier: "GOLD" },
    { email: "leminhd@gmail.com", name: "Lê Minh D", phone: "0934567890", role: "CUSTOMER", loyaltyPoints: 6200, loyaltyTier: "PLATINUM" },
    { email: "phamthie@gmail.com", name: "Phạm Thị E", phone: "0945678901", role: "CUSTOMER", loyaltyPoints: 150, loyaltyTier: "BRONZE" },
    { email: "driver3@xanhsm.com", name: "Ngô Văn F (Xanh SM)", phone: "0956789012", role: "DRIVER", loyaltyPoints: 4500, loyaltyTier: "GOLD", fleetId: xanhSM.id },
    { email: "driver4@xanhsm.com", name: "Đỗ Văn G (Xanh SM)", phone: "0967890123", role: "DRIVER", loyaltyPoints: 7100, loyaltyTier: "PLATINUM", fleetId: xanhSM.id },
    { email: "driver5@lazada.com", name: "Bùi Văn H (Lazada)", phone: "0978901234", role: "DRIVER", loyaltyPoints: 2200, loyaltyTier: "GOLD", fleetId: lazada.id },
    { email: "admin2@evcharge.com", name: "Đỗ Thị K (Admin)", phone: "0989012345", role: "ADMIN", loyaltyPoints: 0, loyaltyTier: "BRONZE" },
    { email: "tech3@evcharge.com", name: "Hoàng Văn L", phone: "0990123456", role: "TECHNICIAN", loyaltyPoints: 0, loyaltyTier: "BRONZE" },
    { email: "nguoiban@gmail.com", name: "Nguyễn Thị M (Shop)", phone: "0901112233", role: "CUSTOMER", loyaltyPoints: 450, loyaltyTier: "BRONZE" },
    { email: "giaothong@gmail.com", name: "Trần Văn N (Giao thông)", phone: "0902223344", role: "CUSTOMER", loyaltyPoints: 1800, loyaltyTier: "SILVER" },
  ] as const;

  const createdUsers: any[] = [];
  for (const u of newUsers) {
    const exists = await prisma.user.findUnique({ where: { email: u.email } }).catch(() => null);
    if (!exists) {
      const created = await prisma.user.create({
        data: { email: u.email, password: pw, name: u.name, phone: u.phone, role: u.role, loyaltyPoints: u.loyaltyPoints, loyaltyTier: u.loyaltyTier, emailVerified: true, fleetId: ("fleetId" in u ? u.fleetId : null) || null, avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.name.replace(/\s/g, "")}&backgroundColor=c0aede` },
      });
      createdUsers.push(created);
    }
  }
  const userB = createdUsers.find(u => u.email === "nguyenvanb@gmail.com");
  const userC = createdUsers.find(u => u.email === "tranthic@gmail.com");
  const userD = createdUsers.find(u => u.email === "leminhd@gmail.com");
  const userE = createdUsers.find(u => u.email === "phamthie@gmail.com");
  const driver3 = createdUsers.find(u => u.email === "driver3@xanhsm.com");
  const driver4 = createdUsers.find(u => u.email === "driver4@xanhsm.com");
  const driver5 = createdUsers.find(u => u.email === "driver5@lazada.com");
  const userM = createdUsers.find(u => u.email === "nguoiban@gmail.com");
  const userN = createdUsers.find(u => u.email === "giaothong@gmail.com");
  console.log(`- Created ${createdUsers.length} additional users`);

  // ── VEHICLES MỚI: đa dạng品牌 ──
  const newVehicles = [
    // Tesla
    { userId: userD?.id, brand: "Tesla", model: "Model 3 Long Range", licensePlate: "51F-78901", connectorType: "CCS2", batteryKwh: 75 },
    { userId: userN?.id, brand: "Tesla", model: "Model Y", licensePlate: "51G-45678", connectorType: "CCS2", batteryKwh: 75 },
    // BYD
    { userId: userB?.id, brand: "BYD", model: "Atto 3", licensePlate: "51H-12345", connectorType: "CCS2", batteryKwh: 60.48 },
    { userId: userC?.id, brand: "BYD", model: "Dolphin", licensePlate: "51J-67890", connectorType: "CCS2", batteryKwh: 44.9 },
    // KIA
    { userId: userE?.id, brand: "KIA", model: "EV6 GT-Line", licensePlate: "51K-23456", connectorType: "CCS2", batteryKwh: 77.4 },
    { userId: userM?.id, brand: "KIA", model: "Niro EV", licensePlate: "51L-78901", connectorType: "CCS2", batteryKwh: 64.8 },
    // Hyundai
    { userId: userB?.id, brand: "Hyundai", model: "Ioniq 5", licensePlate: "51M-34567", connectorType: "CCS2", batteryKwh: 72.6 },
    // VinFast mới
    { userId: userD?.id, brand: "VinFast", model: "VF 9", licensePlate: "51N-89012", connectorType: "CCS2", batteryKwh: 123 },
    { userId: userC?.id, brand: "VinFast", model: "VF 7", licensePlate: "51P-45678", connectorType: "CCS2", batteryKwh: 71 },
    // Xe fleet mới
    { userId: driver3?.id, fleetId: xanhSM.id, brand: "VinFast", model: "VF 5 Plus", licensePlate: "50H-33333", connectorType: "CCS2", batteryKwh: 37.2 },
    { userId: driver4?.id, fleetId: xanhSM.id, brand: "VinFast", model: "VF e34", licensePlate: "50H-44444", connectorType: "CCS2", batteryKwh: 42 },
    { userId: driver5?.id, fleetId: lazada.id, brand: "BYD", model: "T3", licensePlate: "50L-55555", connectorType: "CCS2", batteryKwh: 42 },
    { userId: driver5?.id, fleetId: lazada.id, brand: "VinFast", model: "VF 5 Plus", licensePlate: "50L-66666", connectorType: "CCS2", batteryKwh: 37.2 },
  ];
  for (const v of newVehicles) {
    if (!v.userId) continue;
    const exists = await prisma.vehicle.findUnique({ where: { licensePlate: v.licensePlate } }).catch(() => null);
    if (!exists) await prisma.vehicle.create({ data: v });
  }
  console.log(`- Created ${newVehicles.length} additional vehicles`);

  // ── WALLETS MỚI ──
  const walletData = [
    { user: userB, balance: 350000 },
    { user: userC, balance: 1200000 },
    { user: userD, balance: 3500000 },
    { user: userE, balance: 150000 },
    { user: driver3, balance: 950000 },
    { user: driver4, balance: 1100000 },
    { user: driver5, balance: 780000 },
    { user: userM, balance: 200000 },
    { user: userN, balance: 680000 },
  ];
  for (const w of walletData) {
    if (!w.user) continue;
    await prisma.wallet.upsert({ where: { userId: w.user.id }, update: {}, create: { userId: w.user.id, balance: w.balance } });
  }

  // ── WALLET TRANSACTIONS: lịch sử nạp tiền + thanh toán ──
  const allUsers = [customer, vip, driver1, driver2, userB, userC, userD, driver3, driver4, driver5].filter(Boolean);
  let wtCount = 0;
  for (const u of allUsers) {
    if (!u) continue;
    const wallet = await prisma.wallet.findUnique({ where: { userId: u.id } });
    if (!wallet) continue;
    // Mỗi user có 2-3 giao dịch ví
    const txns = [
      { type: "TOPUP", amount: 200000, note: "Nạp tiền qua VNPay (Techcombank)" },
      { type: "TOPUP", amount: 500000, note: "Nạp tiền qua VNPay (Vietcombank)" },
      { type: "PAYMENT", amount: -85000, note: "Thanh toán hoá đơn EV-20260820-001" },
      { type: "REFUND", amount: 25000, note: "Hoàn tiền do trạm không hoạt động" },
      { type: "PENALTY", amount: -20000, note: "Phạt no-show lịch đặt 14:00 20/08/2026" },
    ] as const;
    for (let i = 0; i < txns.length; i++) {
      const tx = txns[i];
      const bal = wallet.balance + tx.amount;
      const exists = await prisma.walletTransaction.findFirst({ where: { userId: u.id, note: tx.note } });
      if (!exists) {
        await prisma.walletTransaction.create({ data: { userId: u.id, type: tx.type, amount: tx.amount, balance: bal, note: tx.note } });
        wtCount++;
      }
    }
  }
  console.log(`- Created ${wtCount} wallet transactions`);

  // ── REVIEWS MỚI: cho nhiều trạm ──
  const reviewData = [
    { userEmail: "nguyenvanb@gmail.com", stationId: "V-GREEN Landmark 81", rating: 4, comment: "Trạm đẹp, view sông Sài Gòn. Giá cao giờ cao điểm nhưng chấp nhận được.", verified: true },
    { userEmail: "tranthic@gmail.com", stationId: "V-GREEN Landmark 81", rating: 5, comment: "Sạc nhanh CCS2 150kW, cafe ngay cạnh. Rất tiện.", verified: true },
    { userEmail: "leminhd@gmail.com", stationId: "V-GREEN Aeon Bình Tân", rating: 4, comment: "Trạm trong parking Aeon, удоб khi shopping. Có Type 2 22kW.", verified: true },
    { userEmail: "phamthie@gmail.com", stationId: "V-GREEN Aeon Bình Tân", rating: 3, comment: "Đôi khi hết chỗ giờ cao điểm. Cần thêm trụ.", verified: false },
    { userEmail: "nguoiban@gmail.com", stationId: "ChargePlus Cộng Hòa", rating: 4, comment: "Đa connector tốt, hỗ trợ Tesla. Nhân viên nhiệt tình.", verified: true },
    { userEmail: "giaothong@gmail.com", stationId: "EVOne Phú Mỹ Hurt", rating: 4, comment: "Cafe Highlands ngay cạnh, sạc xong uống cà phê. Ưng ý.", verified: true },
    { userEmail: "nguyenvanb@gmail.com", stationId: "V-GREEN Saigon Centre Q1", rating: 5, comment: "Trung tâm Q.1, Takashimaya ngay trên. VIP lounge rất xịn.", verified: true },
    { userEmail: "tranthic@gmail.com", stationId: "V-GREEN Vincom Bà Triệu", rating: 5, comment: "Flagship Hà Nội. 6 trụ nhanh, không bao giờ hết chỗ.", verified: true },
    { userEmail: "leminhd@gmail.com", stationId: "V-GREEN Royal City", rating: 4, comment: "Sạc underground, trượt băng xong sạc xe. Đáng thử.", verified: true },
    { userEmail: "driver3@xanhsm.com", stationId: "V-GREEN Vincom Đồng Khởi", rating: 5, comment: "Lounge tài xế Xanh SM ở đây rất tốt. Có nước miễn phí.", verified: true },
    { userEmail: "driver4@xanhsm.com", stationId: "V-GREEN GigaMall Phạm Văn Đồng", rating: 4, comment: "GigaMall đông nhưng chỗ sạc luôn available. Food court ngon.", verified: true },
    { userEmail: "driver5@lazada.com", stationId: "V-GREEN Lotte Mart Quận 7", rating: 3, comment: "Lotte Mart hơi đông, đôi khi phải xếp hàng. Nhưng có siêu thị.", verified: false },
    { userEmail: "nguoiban@gmail.com", stationId: "V-GREEN Vincom Mega Mall Thảo Điền", rating: 5, comment: "Khu Thảo Điền sang trọng. Coffeeshop ngon, view đẹp.", verified: true },
    { userEmail: "giaothong@gmail.com", stationId: "V-GREEN Aeon Mall Tân Phú", rating: 4, comment: "Food court rộng, sạc kết hợp ăn trưa. Giá hợp lý.", verified: true },
    { userEmail: "nguyenvanb@gmail.com", stationId: "V-GREEN Vincom Lê Văn Việt", rating: 4, comment: "Gần ĐH FPT, đông sinh viên. Sạc buổi chiều luôn có chỗ.", verified: true },
  ];
  let reviewCount = 0;
  for (const r of reviewData) {
    const userObj = await prisma.user.findUnique({ where: { email: r.userEmail } }).catch(() => null);
    if (!userObj) continue;
    const stationObj = await prisma.station.findUnique({ where: { id: r.stationId } }).catch(() => null);
    if (!stationObj) continue;
    const exists = await prisma.review.findUnique({ where: { userId_stationId: { userId: userObj.id, stationId: stationObj.id } } }).catch(() => null);
    if (!exists) {
      await prisma.review.create({ data: { userId: userObj.id, stationId: stationObj.id, rating: r.rating, comment: r.comment, verified: r.verified } });
      reviewCount++;
    }
  }
  // Cập nhật rating cho tất cả station có review
  const stationsWithReviews = await prisma.station.findMany({ include: { reviews: true } });
  for (const s of stationsWithReviews) {
    if (s.reviews.length > 0) {
      const avg = s.reviews.reduce((sum, rev) => sum + rev.rating, 0) / s.reviews.length;
      await prisma.station.update({ where: { id: s.id }, data: { rating: Math.round(avg * 10) / 10, reviewCount: s.reviews.length } });
    }
  }
  console.log(`- Created ${reviewCount} additional reviews`);

  // ── SESSIONS + INVOICES MỚI: lịch sử phong phú ──
  const slots = await prisma.slot.findMany({ where: { status: { not: "MAINTENANCE" } }, take: 15 });
  const newSessions = [
    { userId: userB?.id, slotIdx: 0, daysAgo: 0, energyKwh: 18.5, hourStart: 8 },
    { userId: userB?.id, slotIdx: 3, daysAgo: 2, energyKwh: 42.1, hourStart: 14 },
    { userId: userC?.id, slotIdx: 1, daysAgo: 1, energyKwh: 35.7, hourStart: 17 },
    { userId: userC?.id, slotIdx: 5, daysAgo: 3, energyKwh: 28.9, hourStart: 10 },
    { userId: userD?.id, slotIdx: 2, daysAgo: 0, energyKwh: 62.3, hourStart: 11 },
    { userId: userD?.id, slotIdx: 7, daysAgo: 1, energyKwh: 48.5, hourStart: 16 },
    { userId: userD?.id, slotIdx: 4, daysAgo: 4, energyKwh: 55.2, hourStart: 22 },
    { userId: userE?.id, slotIdx: 6, daysAgo: 1, energyKwh: 22.4, hourStart: 9 },
    { userId: driver3?.id, slotIdx: 8, daysAgo: 0, energyKwh: 27.6, hourStart: 7 },
    { userId: driver3?.id, slotIdx: 10, daysAgo: 2, energyKwh: 31.8, hourStart: 13 },
    { userId: driver4?.id, slotIdx: 9, daysAgo: 0, energyKwh: 24.3, hourStart: 19 },
    { userId: driver4?.id, slotIdx: 11, daysAgo: 1, energyKwh: 29.1, hourStart: 8 },
    { userId: driver5?.id, slotIdx: 12, daysAgo: 0, energyKwh: 19.7, hourStart: 12 },
    { userId: driver5?.id, slotIdx: 13, daysAgo: 3, energyKwh: 36.2, hourStart: 15 },
    { userId: userM?.id, slotIdx: 0, daysAgo: 2, energyKwh: 15.8, hourStart: 20 },
    { userId: userN?.id, slotIdx: 5, daysAgo: 1, energyKwh: 44.6, hourStart: 11 },
  ];
  let sessCount = 0;
  for (let i = 0; i < newSessions.length; i++) {
    const s = newSessions[i];
    if (!s.userId || !slots[s.slotIdx]) continue;
    const slot = slots[s.slotIdx];
    const startTime = new Date();
    startTime.setDate(startTime.getDate() - s.daysAgo);
    startTime.setHours(s.hourStart, 0, 0, 0);
    const durationMs = (s.energyKwh / (slot.powerKw * 0.9)) * 3600000;
    const endTime = new Date(startTime.getTime() + durationMs);
    const hour = s.hourStart;
    const ratePerKwh = (hour >= 9 && hour < 11) || (hour >= 17 && hour < 22) ? 4580 : (hour >= 22 || hour < 6) ? 2570 : 3210;
    const subtotal = Math.round(s.energyKwh * ratePerKwh);
    const sessId = `seed-sess-${Date.now()}-${i}`;
    const sess = await prisma.chargingSession.create({ data: { id: sessId, userId: s.userId, slotId: slot.id, startTime, endTime, energyKwh: s.energyKwh, status: "COMPLETED" } });
    await prisma.invoice.create({
      data: { sessionId: sess.id, userId: s.userId, energyKwh: s.energyKwh, subtotal, discount: 0, amount: subtotal, invoiceNo: `EV${Date.now().toString(36).toUpperCase()}${i + 100}`, pointsEarned: Math.floor(subtotal / 10000), status: i % 4 === 0 ? "UNPAID" : "PAID", paidAt: i % 4 === 0 ? null : endTime, paymentMethod: i % 4 === 0 ? null : "WALLET" },
    });
    sessCount++;
  }
  console.log(`- Created ${sessCount} additional sessions + invoices`);

  // ── PAYMENTS: lịch sử nạp tiền VNPay ──
  const paymentData = [
    { userId: customer?.id, amount: 500000, status: "SUCCESS", provider: "vnpay", bankCode: "TCB", bankTranNo: "20260815123456" },
    { userId: vip?.id, amount: 2000000, status: "SUCCESS", provider: "vnpay", bankCode: "VCB", bankTranNo: "20260810987654" },
    { userId: userB?.id, amount: 300000, status: "SUCCESS", provider: "vnpay", bankCode: "MB", bankTranNo: "20260818112233" },
    { userId: userC?.id, amount: 1000000, status: "SUCCESS", provider: "vnpay", bankCode: "BIDV", bankTranNo: "20260812445566" },
    { userId: userD?.id, amount: 3000000, status: "SUCCESS", provider: "vnpay", bankCode: "Techcombank", bankTranNo: "20260814778899" },
    { userId: driver3?.id, amount: 500000, status: "SUCCESS", provider: "vnpay", bankCode: "VIB", bankTranNo: "20260816334455" },
    { userId: userE?.id, amount: 200000, status: "FAILED", provider: "vnpay", bankCode: "ACB", bankTranNo: "20260819667788" },
    { userId: driver5?.id, amount: 800000, status: "SUCCESS", provider: "vnpay", bankCode: "MSB", bankTranNo: "20260813112244" },
  ] as const;
  let payCount = 0;
  for (const p of paymentData) {
    if (!p.userId) continue;
    const exists = await prisma.payment.findUnique({ where: { txnRef: `VNP-${p.bankTranNo}` } }).catch(() => null);
    if (!exists) {
      await prisma.payment.create({
        data: { userId: p.userId, txnRef: `VNP-${p.bankTranNo}`, amount: p.amount, status: p.status, provider: p.provider, bankCode: p.bankCode, bankTranNo: p.bankTranNo, paidAt: p.status === "SUCCESS" ? new Date(Date.now() - Math.random() * 15 * 86400000) : null },
      });
      payCount++;
    }
  }
  console.log(`- Created ${payCount} payments`);

  // ── LOYALTY TRANSACTIONS ──
  const loyaltyData = [
    { userId: customer?.id, type: "EARN", points: 50, reason: "Phiên sạc 32.5 kWh" },
    { userId: customer?.id, type: "EARN", points: 45, reason: "Phiên sạc 28.2 kWh" },
    { userId: customer?.id, type: "REDEEM", points: -100, reason: "Quy đổi 10,000 ₫ vào ví" },
    { userId: vip?.id, type: "EARN", points: 120, reason: "Phiên sạc 45.0 kWh" },
    { userId: vip?.id, type: "EARN", points: 150, reason: "Phiên sạc 52.3 kWh" },
    { userId: vip?.id, type: "TIER_BONUS", points: 200, reason: "Thưởng lên hạng GOLD" },
    { userId: driver1?.id, type: "EARN", points: 80, reason: "Phiên sạc 28.1 kWh" },
    { userId: driver1?.id, type: "EARN", points: 95, reason: "Phiên sạc 32.4 kWh" },
    { userId: driver1?.id, type: "EARN", points: 70, reason: "Phiên sạc 25.6 kWh" },
    { userId: userD?.id, type: "EARN", points: 200, reason: "Phiên sạc 62.3 kWh Tesla Model 3" },
    { userId: userD?.id, type: "EARN", points: 180, reason: "Phiên sạc 48.5 kWh Tesla Model 3" },
    { userId: userC?.id, type: "EARN", points: 110, reason: "Phiên sạc 35.7 kWh BYD Dolphin" },
    { userId: driver3?.id, type: "EARN", points: 85, reason: "Phiên sạc 27.6 kWh VF 5 Plus" },
    { userId: driver4?.id, type: "EARN", points: 90, reason: "Phiên sạc 24.3 kWh VF e34" },
  ] as const;
  let loyCount = 0;
  for (const l of loyaltyData) {
    if (!l.userId) continue;
    const exists = await prisma.loyaltyTransaction.findFirst({ where: { userId: l.userId, reason: l.reason } });
    if (!exists) {
      const userObj = await prisma.user.findUnique({ where: { id: l.userId }, select: { loyaltyPoints: true } });
      await prisma.loyaltyTransaction.create({ data: { userId: l.userId, type: l.type, points: l.points, balance: userObj?.loyaltyPoints || 0, reason: l.reason } });
      loyCount++;
    }
  }
  console.log(`- Created ${loyCount} loyalty transactions`);

  // ── VOUCHER USAGE: một số voucher đã được dùng ──
  const voucherW = await prisma.voucher.findUnique({ where: { code: "WELCOME50" } });
  const voucherV = await prisma.voucher.findUnique({ where: { code: "VINFAST10" } });
  let vuCount = 0;
  if (voucherW) {
    const invs = await prisma.invoice.findMany({ where: { userId: customer?.id, status: "PAID" }, take: 1 });
    if (invs.length > 0) {
      const exists = await prisma.voucherUsage.findFirst({ where: { voucherId: voucherW.id, userId: customer?.id } });
      if (!exists) {
        await prisma.voucherUsage.create({ data: { voucherId: voucherW.id, userId: customer!.id, invoiceId: invs[0].id, discount: 50000 } });
        vuCount++;
      }
    }
  }
  if (voucherV) {
    const invs = await prisma.invoice.findMany({ where: { userId: userD?.id, status: "PAID" }, take: 1 });
    if (invs.length > 0) {
      const exists = await prisma.voucherUsage.findFirst({ where: { voucherId: voucherV.id, userId: userD?.id } });
      if (!exists) {
        await prisma.voucherUsage.create({ data: { voucherId: voucherV.id, userId: userD!.id, invoiceId: invs[0].id, discount: 30000 } });
        vuCount++;
      }
    }
  }
  console.log(`- Created ${vuCount} voucher usages`);

  console.log("Seed done!");
  console.log("- 18 users (Admin x2, Customer x8, Driver x6, Tech x2)");
  console.log("- 2 Fleets: Xanh SM (15% off), Lazada EV (10% off)");
  console.log("- 17 vehicles (VinFast x8, Tesla x2, BYD x3, KIA x2, Hyundai x1, Lazada x1)");
  console.log("- 16 stations: 13 V-GREEN HCM + 2 V-GREEN HN + 2 third-party");
  console.log("- 6 tariffs (V-GREEN realistic: 2,570 - 4,580 VND/kWh)");
  console.log("- 6 vouchers");
  console.log("- 18 reviews across 12 stations");
  console.log("- 28+ charging sessions + invoices");
  console.log("- 50+ wallet transactions");
  console.log("- 8 payments (VNPay)");
  console.log("- 14 loyalty transactions");
  console.log("- 5 maintenance tickets");
  console.log("- 3 pending reservations");
  console.log("- 5 notifications");
}

main().catch(console.error).finally(() => prisma.$disconnect());
