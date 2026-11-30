"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CustomerShell from "./shells/CustomerShell";
import AdminShell from "./shells/AdminShell";
import TechnicianShell from "./shells/TechnicianShell";
import DriverShell from "./shells/DriverShell";
import OperatorShell from "./shells/OperatorShell";

/** Shell tối giản cho khách anonymous ở trang public (vd: bản đồ trạm). */
function GuestShell({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <div className="min-h-screen" style={{ background: "var(--bg)" }}>
      <header className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: "var(--border)" }}>
        <div>
          <span className="font-bold text-emerald-600">V-GREEN</span>
          {title && <span className="ml-3 text-sm text-muted">{title}</span>}
        </div>
        <div className="flex gap-2">
          <a href="/login" className="btn-secondary text-xs">Đăng nhập</a>
          <a href="/register" className="btn-primary text-xs">Đăng ký</a>
        </div>
      </header>
      <main className="p-4">{children}</main>
    </div>
  );
}

export default function RoleShell({ children, title, public: isPublic }: { children: React.ReactNode; title?: string; public?: boolean }) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const u = localStorage.getItem("user");
    if (!u) { if (!isPublic) router.push("/login"); return; }
    try { setUser(JSON.parse(u)); } catch { localStorage.removeItem("user"); if (!isPublic) router.push("/login"); }
  }, []);

  if (!mounted) return null;
  // Trang public: khách anonymous vẫn xem được nội dung read-only qua GuestShell;
  // action cần auth (đặt chỗ…) sẽ yêu cầu login ở bước đó.
  if (!user) return isPublic ? <GuestShell title={title}>{children}</GuestShell> : null;
  const role = user.role;

  if (role === "ADMIN") return <AdminShell title={title} user={user}>{children}</AdminShell>;
  if (role === "OPERATOR") return <OperatorShell title={title} user={user}>{children}</OperatorShell>;
  if (role === "TECHNICIAN") return <TechnicianShell title={title} user={user}>{children}</TechnicianShell>;
  if (role === "DRIVER") return <DriverShell title={title} user={user}>{children}</DriverShell>;
  return <CustomerShell title={title} user={user}>{children}</CustomerShell>;
}
