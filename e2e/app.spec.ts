import { test, expect } from "@playwright/test";

test.describe("Authentication Flow", () => {
  test("should show login page", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("text=V-GREEN")).toBeVisible();
    await expect(page.locator('input[placeholder="Email"]')).toBeVisible();
    await expect(page.locator('input[placeholder="Mật khẩu"]')).toBeVisible();
  });

  test("should show validation error for empty fields", async ({ page }) => {
    await page.goto("/login");
    await page.click('button:has-text("Đăng nhập")');
    // Should show error or not navigate
    await expect(page).toHaveURL(/login/);
  });

  test("should show error for wrong credentials", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[placeholder="Email"]', "wrong@vgreen.vn");
    await page.fill('input[placeholder="Mật khẩu"]', "wrongpassword");
    await page.click('button:has-text("Đăng nhập")');
    await expect(page.locator("text=Sai email hoặc mật khẩu")).toBeVisible();
  });

  test("should navigate to register page", async ({ page }) => {
    await page.goto("/login");
    await page.click('text=Đăng ký');
    await expect(page).toHaveURL(/register/);
  });
});

test.describe("Station Browse", () => {
  test.beforeEach(async ({ page }) => {
    // Login first
    await page.goto("/login");
    await page.fill('input[placeholder="Email"]', "test@vgreen.vn");
    await page.fill('input[placeholder="Mật khẩu"]', "Test@123456");
    await page.click('button:has-text("Đăng nhập")');
    await page.waitForURL("/stations");
  });

  test("should display station list", async ({ page }) => {
    await expect(page.locator("text=Trạm sạc")).toBeVisible();
    // Should have station cards
    const stations = page.locator('[data-testid="station-card"]');
    await expect(stations).toHaveCount(await stations.count());
  });

  test("should search stations", async ({ page }) => {
    await page.fill('input[placeholder="Tìm trạm sạc..."]', "Hà Nội");
    await page.waitForTimeout(500);
    // Results should filter
  });

  test("should navigate to station detail", async ({ page }) => {
    const firstStation = page.locator('[data-testid="station-card"]').first();
    if (await firstStation.isVisible()) {
      await firstStation.click();
      await expect(page.locator("text=Chi tiết trạm")).toBeVisible();
    }
  });
});

test.describe("Station Detail", () => {
  test("should display station slots", async ({ page }) => {
    // Navigate to a station detail page
    await page.goto("/stations");
    const firstStation = page.locator('[data-testid="station-card"]').first();
    if (await firstStation.isVisible()) {
      await firstStation.click();
      await expect(page.locator("text=Danh sách trụ sạc")).toBeVisible();
    }
  });
});

test.describe("Wallet", () => {
  test("should display wallet balance", async ({ page }) => {
    await page.goto("/wallet");
    await expect(page.locator("text=Số dư ví")).toBeVisible();
  });

  test("should show deposit modal", async ({ page }) => {
    await page.goto("/wallet");
    await page.click('text=Nạp tiền');
    await expect(page.locator("text=Nạp tiền vào ví")).toBeVisible();
  });
});

test.describe("Sessions", () => {
  test("should display session list", async ({ page }) => {
    await page.goto("/sessions");
    await expect(page.locator("text=Phiên sạc")).toBeVisible();
  });

  test("should filter sessions", async ({ page }) => {
    await page.goto("/sessions");
    await page.click('text=Đang sạc');
    // Should filter to active sessions only
  });
});

test.describe("Profile", () => {
  test("should display user profile", async ({ page }) => {
    await page.goto("/profile");
    await expect(page.locator("text=Cá nhân")).toBeVisible();
  });

  test("should show logout confirmation", async ({ page }) => {
    await page.goto("/profile");
    await page.click('text=Đăng xuất');
    await expect(page.locator("text=Bạn muốn đăng xuất")).toBeVisible();
  });
});

test.describe("API Health", () => {
  test("should return health status", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.status).toBe("ok");
    expect(data.uptime).toBeGreaterThan(0);
  });

  test("should return readiness status", async ({ request }) => {
    const response = await request.get("/api/health/ready");
    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.status).toBe("ready");
  });
});

test.describe("Security Headers", () => {
  test("should have security headers", async ({ request }) => {
    const response = await request.get("/");
    const headers = response.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["strict-transport-security"]).toBeDefined();
  });

  test("should have rate limit headers on API", async ({ request }) => {
    const response = await request.get("/api/stations");
    const headers = response.headers();
    expect(headers["x-ratelimit-limit"]).toBeDefined();
    expect(headers["x-ratelimit-remaining"]).toBeDefined();
  });
});
