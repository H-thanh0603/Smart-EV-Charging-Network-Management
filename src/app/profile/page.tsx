"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [tab, setTab] = useState<"profile" | "password">("profile");
  const [form, setForm] = useState({ name: "", phone: "" });
  const [pwForm, setPwForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/auth/me");
      const u = await res.json();
      setUser(u);
      setForm({ name: u.name || "", phone: u.phone || "" });
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const u = await res.json();
        localStorage.setItem("user", JSON.stringify(u));
        toast("Cập nhật thông tin cá nhân thành công!", "success");
        load();
      } else {
        toast("Không thể cập nhật thông tin", "error");
      }
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
    }
    setSaving(false);
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast("Mật khẩu xác nhận không khớp", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldPassword: pwForm.oldPassword,
          newPassword: pwForm.newPassword,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        toast("Đổi mật khẩu thành công!", "success");
        setPwForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
      } else {
        toast(d.error || "Mật khẩu cũ không chính xác", "error");
      }
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <AppShell title="Hồ sơ cá nhân">
        <div className="max-w-3xl mx-auto py-16 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm text-muted">Đang tải hồ sơ tài khoản...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Tài khoản cá nhân">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* User Identity Hero Card */}
        <div
          className="card volt-line p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 border-2"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 flex items-center justify-center text-white text-2xl font-black shadow-lg">
              {user?.name?.[0]?.toUpperCase() || "U"}
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold font-display">{user?.name}</h2>
              <p className="text-xs text-muted font-mono">{user?.email}</p>
              <div className="flex items-center gap-2 pt-1">
                <span className="badge-emerald text-[10px] font-bold">
                  Vai trò: {user?.role}
                </span>
                {user?.loyaltyTier && (
                  <span className="badge-purple text-[10px] font-bold">
                    ⭐ Hạng {user.loyaltyTier}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl border shadow-sm w-fit" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
          <button
            onClick={() => setTab("profile")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              tab === "profile"
                ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                : "text-muted hover:text-emerald-600"
            }`}
          >
            Thông tin cá nhân
          </button>
          <button
            onClick={() => setTab("password")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              tab === "password"
                ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                : "text-muted hover:text-emerald-600"
            }`}
          >
            Bảo mật & Đổi mật khẩu
          </button>
        </div>

        {/* Form Containers */}
        {tab === "profile" ? (
          <div className="card p-6 sm:p-7 space-y-5">
            <h3 className="font-bold text-base font-display">Chỉnh sửa thông tin liên hệ</h3>
            <form onSubmit={saveProfile} className="space-y-4">
              <div>
                <label className="label">Địa chỉ Email</label>
                <input
                  type="email"
                  value={user?.email || ""}
                  disabled
                  className="input bg-slate-100 dark:bg-slate-800 opacity-70 cursor-not-allowed font-mono text-xs"
                />
                <p className="text-[11px] text-muted mt-1">Email được cố định dùng làm mã định danh</p>
              </div>

              <div>
                <label className="label">Họ và tên hiển thị</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input font-bold"
                  required
                />
              </div>

              <div>
                <label className="label">Số điện thoại</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="input font-mono"
                  placeholder="0901234567"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn-primary !py-3 text-xs font-bold"
              >
                {saving ? "Đang lưu thay đổi..." : "Lưu thay đổi hồ sơ"}
              </button>
            </form>
          </div>
        ) : (
          <div className="card p-6 sm:p-7 space-y-5">
            <h3 className="font-bold text-base font-display">Thiết lập mật khẩu mới</h3>
            <form onSubmit={changePassword} className="space-y-4">
              <div>
                <label className="label">Mật khẩu hiện tại</label>
                <input
                  type="password"
                  value={pwForm.oldPassword}
                  onChange={(e) => setPwForm({ ...pwForm, oldPassword: e.target.value })}
                  className="input"
                  placeholder="••••••••"
                  required
                />
              </div>

              <div>
                <label className="label">Mật khẩu mới</label>
                <input
                  type="password"
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  className="input"
                  placeholder="Tối thiểu 6 ký tự"
                  required
                  minLength={6}
                />
              </div>

              <div>
                <label className="label">Xác nhận mật khẩu mới</label>
                <input
                  type="password"
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  className="input"
                  placeholder="Nhập lại mật khẩu mới"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={saving || !pwForm.oldPassword || !pwForm.newPassword || !pwForm.confirmPassword}
                className="btn-primary !py-3 text-xs font-bold"
              >
                {saving ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
              </button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
