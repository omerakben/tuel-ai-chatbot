"use client";

import { authService } from "@/services/auth.service";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState, ReactNode } from "react";

interface ProtectedRouteProps {
  children: ReactNode;
  requireInstructor?: boolean;
}

export function ProtectedRoute({ children, requireInstructor = false }: ProtectedRouteProps) {
  const router = useRouter();
  const { status } = useSession();
  const [isAllowed, setIsAllowed] = useState(false);

  useEffect(() => {
    if (status === "loading") {
      return;
    }

    const hasShareAccess = authService.isAuthenticated();

    if (requireInstructor) {
      if (status !== "authenticated") {
        router.replace("/login");
        setIsAllowed(false);
        return;
      }
      setIsAllowed(true);
      return;
    }

    if (status === "authenticated" || hasShareAccess) {
      setIsAllowed(true);
      return;
    }

    router.replace("/login");
    setIsAllowed(false);
  }, [status, requireInstructor, router]);

  if (status === "loading") {
    return null;
  }

  if (!isAllowed) {
    return null;
  }

  return <>{children}</>;
}
