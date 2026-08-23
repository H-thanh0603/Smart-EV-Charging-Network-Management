"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon, BoltMark } from "@/components/ui/Icon";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        setError(data.error || "Đăng ký không thành công");
        return;
      }
      router.push(`/verify-email?email=${encodeURIComponent(form.email)}`);
    } catch {
      setError("Lỗi kết nối máy chủ");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--bg)" }}>
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex w-14 h-14 bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 rounded-3xl items-center justify-center text-white shadow-xl shadow-emerald-500/20">
            <BoltMark className="w-7 h-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight">Tạo tài khoản EV Charge</h1>
          <p className="text-xs sm:text-sm text-muted">
            Tham gia mạng lưới sạc xe điện thông minh hàng đầu Việt Nam
          </p>
        </div>

        <div className="card volt-line p-6 sm:p-8 space-y-5 border-2 shadow-xl">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <Icon name="warning" className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Họ và tên của bạn</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input"
                placeholder="Nguyễn Văn A"
                required
              />
            </div>

            <div>
              <label className="label">Địa chỉ Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input"
                placeholder="name@example.com"
                required
              />
            </div>

            <div>
              <label className="label">Số điện thoại liên hệ</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input font-mono"
                placeholder="0901 234 567"
              />
            </div>

            <div>
              <label className="label">Mật khẩu bảo mật</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="input"
                placeholder="Tối thiểu 6 ký tự"
                required
                minLength={6}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full !py-3 font-bold text-sm justify-center shadow-lg"
            >
              <span>{loading ? "Đang tạo tài khoản..." : "Xác nhận Đăng ký →"}</span>
            </button>
          </form>
        </div>

        <p className="text-center text-xs sm:text-sm text-muted">
          Đã có tài khoản EV Charge?{" "}
          <Link href="/login" className="text-emerald-600 font-bold hover:underline">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
