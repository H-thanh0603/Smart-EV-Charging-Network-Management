"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon, BoltMark } from "@/components/ui/Icon";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại");
        return;
      }
      localStorage.setItem("user", JSON.stringify(data.user));
      if (data.user.role === "ADMIN") router.push("/admin");
      else if (data.user.role === "TECHNICIAN") router.push("/technician");
      else if (data.user.role === "DRIVER") router.push("/driver");
      else router.push("/stations");
    } catch {
      setError("Lỗi kết nối máy chủ");
      setLoading(false);
    }
  }

  function quickLogin(e: string) {
    setEmail(e);
    setPassword("123456");
  }

  return (
    <div className="min-h-screen flex" style={{ background: "var(--bg)" }}>
      {/* Brand Hero Side (Desktop) */}
      <div
        className="hidden lg:flex flex-1 relative overflow-hidden text-white flex-col justify-between p-12"
        style={{
          background: "linear-gradient(135deg, #022c22 0%, #064e3b 40%, #0891b2 85%, #0e7490 100%)"
        }}
      >
        <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, #34d399 0%, transparent 40%), radial-gradient(circle at 80% 80%, #38bdf8 0%, transparent 40%)" }}></div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white shadow-lg border border-white/30">
            <BoltMark className="w-6 h-6" />
          </div>
          <div>
            <span className="font-extrabold text-xl font-display tracking-tight">EV CHARGE VN</span>
            <span className="block text-[10px] text-emerald-200 uppercase tracking-widest">Smart Charging Network</span>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-semibold text-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Hạ tầng trạm sạc tiêu chuẩn quốc tế OCPP 1.6-J
          </div>

          <h2 className="text-4xl sm:text-5xl font-black font-display leading-tight tracking-tight">
            Mạng lưới sạc xe điện thông minh & bền vững.
          </h2>

          <p className="text-emerald-100 text-base leading-relaxed">
            Hỗ trợ toàn diện khách hàng cá nhân, đội xe Xanh SM Fleet và hệ thống điều hành trạm phủ khắp 63 tỉnh thành.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/20">
            <div>
              <p className="text-3xl font-black font-display tracking-tight">150K+</p>
              <p className="text-xs text-emerald-200 mt-0.5">Cổng sạc toàn quốc</p>
            </div>
            <div>
              <p className="text-3xl font-black font-display tracking-tight">99.9%</p>
              <p className="text-xs text-emerald-200 mt-0.5">Uptime vận hành</p>
            </div>
            <div>
              <p className="text-3xl font-black font-display tracking-tight">4.9★</p>
              <p className="text-xs text-emerald-200 mt-0.5">Trải nghiệm tài xế</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-emerald-200">
          <p>© 2026 EV Charge VN • Powered by V-GREEN Infrastructure</p>
          <div className="flex gap-4">
            <Link href="/" className="hover:text-white transition">Trang chủ</Link>
            <Link href="/stations" className="hover:text-white transition">Bản đồ trạm</Link>
          </div>
        </div>
      </div>

      {/* Login Form Side */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2">
            <div className="lg:hidden flex items-center gap-2 mb-4">
              <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-white shadow-md">
                <BoltMark className="w-6 h-6" />
              </div>
              <span className="font-extrabold text-lg font-display">EV CHARGE VN</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight">Đăng nhập tài khoản</h1>
            <p className="text-xs sm:text-sm text-muted">
              Đăng nhập để quản lý lịch sạc, nạp ví và nhận ưu đãi độc quyền
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <Icon name="warning" className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Địa chỉ Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="name@example.com"
                required
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="label !mb-0">Mật khẩu</label>
                <Link href="/forgot-password" className="text-xs font-semibold text-emerald-600 hover:underline">
                  Quên mật khẩu?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pr-10"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                >
                  <Icon name={showPassword ? "eye" : "eyeOff"} className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full !py-3 font-bold text-sm justify-center shadow-lg"
            >
              <span>{loading ? "Đang xác thực..." : "Đăng nhập vào hệ thống →"}</span>
            </button>
          </form>

          <p className="text-center text-xs sm:text-sm text-muted">
            Chưa có tài khoản?{" "}
            <Link href="/register" className="text-emerald-600 font-bold hover:underline">
              Đăng ký tài khoản miễn phí
            </Link>
          </p>

          {/* 1-Click Demo Credentials */}
          <div className="card volt-line p-4 space-y-3 border-2 border-dashed" style={{ borderColor: "var(--border-strong)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Icon name="sparkles" className="w-3.5 h-3.5 text-amber-500" />
              <span>Đăng nhập nhanh 1-chạm (Tài khoản demo)</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { e: "customer@evcharge.com", l: "Khách lẻ cá nhân", role: "CUSTOMER", color: "text-emerald-600" },
                { e: "driver@xanhsm.com", l: "Tài xế Xanh SM", role: "DRIVER", color: "text-green-600" },
                { e: "admin@evcharge.com", l: "Quản trị viên HQ", role: "ADMIN", color: "text-purple-600" },
                { e: "tech@evcharge.com", l: "Kỹ thuật viên", role: "TECHNICIAN", color: "text-amber-600" },
              ].map((d) => (
                <button
                  key={d.e}
                  type="button"
                  onClick={() => quickLogin(d.e)}
                  className="p-2 text-left rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500 hover:text-white transition group border"
                  style={{ borderColor: "var(--border)" }}
                >
                  <p className="font-bold text-xs group-hover:text-white transition">{d.l}</p>
                  <p className="text-[10px] text-muted group-hover:text-white/80 transition truncate font-mono">{d.e}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
