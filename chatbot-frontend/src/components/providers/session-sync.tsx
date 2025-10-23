"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

import { authService } from "@/services/auth.service";
import type { AuthSessionPayload } from "@/services/auth.service";

export function SessionSync() {
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status === "loading") {
      return;
    }

    authService.syncFromSession(session as AuthSessionPayload | null);
  }, [session, status]);

  return null;
}
