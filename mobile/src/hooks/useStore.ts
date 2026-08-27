import { create } from "zustand";
import { api } from "../services/api";

// ==================== AUTH STORE ====================
type AuthState = {
  user: any | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; phone: string }) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email, password) => {
    const user = await api.login(email, password);
    set({ user, isAuthenticated: true });
  },

  register: async (data) => {
    await api.register(data);
  },

  logout: async () => {
    await api.logout();
    set({ user: null, isAuthenticated: false });
  },

  loadUser: async () => {
    try {
      const user = await api.getProfile();
      set({ user, isAuthenticated: true, isLoading: false });
    } catch {
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
}));

// ==================== STATION STORE ====================
type StationState = {
  stations: any[];
  selectedStation: any | null;
  isLoading: boolean;
  fetchStations: (params?: { city?: string; search?: string }) => Promise<void>;
  selectStation: (station: any) => void;
};

export const useStationStore = create<StationState>((set) => ({
  stations: [],
  selectedStation: null,
  isLoading: false,

  fetchStations: async (params) => {
    set({ isLoading: true });
    try {
      const stations = await api.getStations(params);
      set({ stations, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },

  selectStation: (station) => set({ selectedStation: station }),
}));

// ==================== WALLET STORE ====================
type WalletState = {
  balance: number;
  transactions: any[];
  isLoading: boolean;
  fetchWallet: () => Promise<void>;
  fetchTransactions: () => Promise<void>;
};

export const useWalletStore = create<WalletState>((set) => ({
  balance: 0,
  transactions: [],
  isLoading: false,

  fetchWallet: async () => {
    try {
      const wallet = await api.getWallet();
      set({ balance: wallet.balance });
    } catch { /* ignore */ }
  },

  fetchTransactions: async () => {
    set({ isLoading: true });
    try {
      const transactions = await api.getWalletTransactions({ limit: 20 });
      set({ transactions, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },
}));

// ==================== SESSION STORE ====================
type SessionState = {
  sessions: any[];
  activeSession: any | null;
  isLoading: boolean;
  fetchSessions: (status?: string) => Promise<void>;
};

export const useSessionStore = create<SessionState>((set) => ({
  sessions: [],
  activeSession: null,
  isLoading: false,

  fetchSessions: async (status) => {
    set({ isLoading: true });
    try {
      const sessions = await api.getMySessions({ status });
      const active = sessions.find((s: any) => s.status === "ACTIVE");
      set({ sessions, activeSession: active || null, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },
}));
