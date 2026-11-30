"use client";
import RoleShell from "./RoleShell";

export default function AppShell({ children, title, public: isPublic }: { children: React.ReactNode; title?: string; public?: boolean }) {
  return <RoleShell title={title} public={isPublic}>{children}</RoleShell>;
}
