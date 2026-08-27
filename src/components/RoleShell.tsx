"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CustomerShell from "./shells/CustomerShell";
import AdminShell from "./shells/AdminShell";
import TechnicianShell from "./shells/TechnicianShell";
import DriverShell from "./shells/DriverShell";
import OperatorShell from "./shells/OperatorShell";

export default function RoleShell({ children, title }: { children: React.ReactNode; title?: string }) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const u = localStorage.getItem("user");
    if (!u) { router.push("/login"); return; }
    try { setUser(JSON.parse(u)); } catch { localStorage.removeItem("user"); router.push("/login"); }
  }, []);

  if (!mounted || !user) return null;
  const role = user.role;

  if (role === "ADMIN") return <AdminShell title={title} user={user}>{children}</AdminShell>;
  if (role === "OPERATOR") return <OperatorShell title={title} user={user}>{children}</OperatorShell>;
  if (role === "TECHNICIAN") return <TechnicianShell title={title} user={user}>{children}</TechnicianShell>;
  if (role === "DRIVER") return <DriverShell title={title} user={user}>{children}</DriverShell>;
  return <CustomerShell title={title} user={user}>{children}</CustomerShell>;
}
