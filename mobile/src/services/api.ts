import axios, { AxiosInstance, AxiosError } from "axios";
import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";

class ApiService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      timeout: 15000,
      headers: { "Content-Type": "application/json" },
    });

    // Request interceptor: attach token
    this.client.interceptors.request.use(async (config) => {
      const token = await SecureStore.getItemAsync("ev_token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Response interceptor: handle 401 + refresh token
    this.client.interceptors.response.use(
      (res) => res,
      async (error: AxiosError) => {
        const originalRequest = error.config as any;

        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            const refreshToken = await SecureStore.getItemAsync("ev_refresh");
            if (refreshToken) {
              const res = await axios.post(`${API_URL}/api/auth/refresh`, null, {
                withCredentials: true,
                headers: { Cookie: `ev_refresh=${refreshToken}` },
              });

              const { token } = res.data;
              await SecureStore.setItemAsync("ev_token", token);
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return this.client(originalRequest);
            }
          } catch {
            // Refresh failed — logout
            await SecureStore.deleteItemAsync("ev_token");
            await SecureStore.deleteItemAsync("ev_refresh");
          }
        }

        return Promise.reject(error);
      }
    );
  }

  // ==================== AUTH ====================
  async login(email: string, password: string) {
    const res = await this.client.post("/api/auth/login", { email, password });
    const { token, user } = res.data;
    await SecureStore.setItemAsync("ev_token", token);
    if (res.headers["set-cookie"]) {
      const refreshCookie = res.headers["set-cookie"].find((c: string) => c.startsWith("ev_refresh="));
      if (refreshCookie) {
        const value = refreshCookie.split(";")[0].split("=")[1];
        await SecureStore.setItemAsync("ev_refresh", value);
      }
    }
    return user;
  }

  async register(data: { name: string; email: string; password: string; phone: string }) {
    const res = await this.client.post("/api/auth/register", data);
    return res.data;
  }

  async logout() {
    await this.client.post("/api/auth/logout");
    await SecureStore.deleteItemAsync("ev_token");
    await SecureStore.deleteItemAsync("ev_refresh");
  }

  // ==================== STATIONS ====================
  async getStations(params?: { city?: string; search?: string; connectorType?: string }) {
    const res = await this.client.get("/api/stations", { params });
    return res.data.stations;
  }

  async getStation(id: string) {
    const res = await this.client.get(`/api/stations/${id}`);
    return res.data;
  }

  async getStationSlots(stationId: string) {
    const res = await this.client.get(`/api/stations/${stationId}/slots`);
    return res.data.slots;
  }

  // ==================== SESSIONS ====================
  async getMySessions(params?: { status?: string }) {
    const res = await this.client.get("/api/sessions", { params });
    return res.data.sessions;
  }

  async startSession(slotId: string, vehicleId: string) {
    const res = await this.client.post("/api/sessions/start", { slotId, vehicleId });
    return res.data;
  }

  async stopSession(sessionId: string) {
    const res = await this.client.post(`/api/sessions/${sessionId}/stop`);
    return res.data;
  }

  // ==================== WALLET ====================
  async getWallet() {
    const res = await this.client.get("/api/wallet");
    return res.data;
  }

  async getWalletTransactions(params?: { limit?: number }) {
    const res = await this.client.get("/api/wallet/transactions", { params });
    return res.data.transactions;
  }

  async depositFunds(amount: number, method: string) {
    const res = await this.client.post("/api/wallet/deposit", { amount, method });
    return res.data;
  }

  // ==================== PAYMENTS ====================
  async getPayments(params?: { status?: string }) {
    const res = await this.client.get("/api/payments", { params });
    return res.data.payments;
  }

  // ==================== USER ====================
  async getProfile() {
    const res = await this.client.get("/api/auth/me");
    return res.data.user;
  }

  async updateProfile(data: { name?: string; phone?: string; avatar?: string }) {
    const res = await this.client.put("/api/auth/me", data);
    return res.data;
  }

  // ==================== LOYALTY ====================
  async getLoyaltyStatus() {
    const res = await this.client.get("/api/loyalty");
    return res.data;
  }

  async redeemLoyaltyPoints(points: number) {
    const res = await this.client.post("/api/loyalty/redeem", { points });
    return res.data;
  }

  // ==================== VOUCHERS ====================
  async getVouchers() {
    const res = await this.client.get("/api/vouchers");
    return res.data.vouchers;
  }

  async redeemVoucher(code: string) {
    const res = await this.client.post("/api/vouchers/redeem", { code });
    return res.data;
  }

  // ==================== NOTIFICATIONS ====================
  async getNotifications() {
    const res = await this.client.get("/api/notifications");
    return res.data.notifications;
  }

  async markNotificationRead(id: string) {
    await this.client.put(`/api/notifications/${id}/read`);
  }
}

export const api = new ApiService();
