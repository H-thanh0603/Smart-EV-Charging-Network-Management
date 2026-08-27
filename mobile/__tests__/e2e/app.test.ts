/**
 * Detox E2E Tests — Mobile App
 *
 * Run: npx detox test --configuration ios.sim.debug
 */
import { by, device, element, expect } from "detox";

describe("V-GREEN Mobile App", () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
  });

  beforeEach(async () => {
    await device.reloadReactNative();
  });

  describe("Login Flow", () => {
    it("should show login screen", async () => {
      await expect(element(by.text("V-GREEN"))).toBeVisible();
      await expect(element(by.text("Smart EV Charging"))).toBeVisible();
      await expect(element(by.id("email-input"))).toBeVisible();
      await expect(element(by.id("password-input"))).toBeVisible();
      await expect(element(by.id("login-button"))).toBeVisible();
    });

    it("should show error for empty fields", async () => {
      await element(by.id("login-button")).tap();
      await expect(element(by.text("Vui lòng nhập email và mật khẩu"))).toBeVisible();
    });

    it("should show error for wrong credentials", async () => {
      await element(by.id("email-input")).typeText("wrong@vgreen.vn");
      await element(by.id("password-input")).typeText("wrongpassword");
      await element(by.id("login-button")).tap();
      await expect(element(by.text("Sai email hoặc mật khẩu"))).toBeVisible();
    });

    it("should navigate to register", async () => {
      await element(by.text("Đăng ký")).tap();
      await expect(element(by.text("Đăng ký tài khoản"))).toBeVisible();
    });
  });

  describe("Station Browse", () => {
    beforeAll(async () => {
      // Login first
      await element(by.id("email-input")).typeText("test@vgreen.vn");
      await element(by.id("password-input")).typeText("Test@123456");
      await element(by.id("login-button")).tap();
      await waitFor(element(by.text("Trạm sạc")))
        .toBeVisible()
        .withTimeout(5000);
    });

    it("should show station list", async () => {
      await expect(element(by.text("Trạm sạc"))).toBeVisible();
      await expect(element(by.id("station-list"))).toBeVisible();
    });

    it("should search stations", async () => {
      await element(by.id("search-input")).typeText("Hà Nội");
      await waitFor(element(by.id("station-list")))
        .toExist()
        .withTimeout(1000);
    });

    it("should navigate to station detail", async () => {
      await element(by.id("station-card")).atIndex(0).tap();
      await expect(element(by.text("Chi tiết trạm"))).toBeVisible();
    });
  });

  describe("Station Detail", () => {
    it("should show station slots", async () => {
      await expect(element(by.text("Danh sách trụ sạc"))).toBeVisible();
    });

    it("should show slot details", async () => {
      await expect(element(by.id("slot-list"))).toBeVisible();
    });
  });

  describe("Sessions", () => {
    it("should show session list", async () => {
      await element(by.text("Phiên sạc")).tap();
      await expect(element(by.text("Phiên sạc"))).toBeVisible();
    });

    it("should filter sessions", async () => {
      await element(by.text("Đang sạc")).tap();
      await expect(element(by.id("session-list"))).toBeVisible();
    });
  });

  describe("Wallet", () => {
    it("should show wallet balance", async () => {
      await element(by.text("Ví tiền")).tap();
      await expect(element(by.text("Số dư ví"))).toBeVisible();
    });

    it("should show deposit modal", async () => {
      await element(by.text("Nạp tiền")).tap();
      await expect(element(by.text("Nạp tiền vào ví"))).toBeVisible();
    });
  });

  describe("Profile", () => {
    it("should show user profile", async () => {
      await element(by.text("Cá nhân")).tap();
      await expect(element(by.text("Cá nhân"))).toBeVisible();
    });

    it("should show logout confirmation", async () => {
      await element(by.text("Đăng xuất")).tap();
      await expect(element(by.text("Bạn muốn đăng xuất"))).toBeVisible();
    });
  });

  describe("Navigation", () => {
    it("should navigate between tabs", async () => {
      // Home
      await element(by.text("Trạm sạc")).tap();
      await expect(element(by.text("Tìm trạm sạc gần bạn"))).toBeVisible();

      // Sessions
      await element(by.text("Phiên sạc")).tap();
      await expect(element(by.text("Phiên sạc"))).toBeVisible();

      // Wallet
      await element(by.text("Ví tiền")).tap();
      await expect(element(by.text("Số dư ví"))).toBeVisible();

      // Profile
      await element(by.text("Cá nhân")).tap();
      await expect(element(by.text("Cá nhân"))).toBeVisible();
    });
  });
});
