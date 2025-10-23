"use client";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { Navigation } from "@/components/layout/navigation";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute requireInstructor={true}>
      <div className="min-h-screen flex flex-col">
        <Navigation />
        <main className="flex-1 bg-slate-50/60">{children}</main>
      </div>
    </ProtectedRoute>
  );
}
