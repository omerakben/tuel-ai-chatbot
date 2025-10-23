"use client";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { Navigation } from "@/components/layout/navigation";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute requireInstructor={true}>
      <div className="flex flex-col min-h-screen">
        <Navigation />
        <main className="flex-1 relative">{children}</main>
      </div>
    </ProtectedRoute>
  );
}
