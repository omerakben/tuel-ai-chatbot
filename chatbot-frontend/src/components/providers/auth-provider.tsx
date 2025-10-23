"use client";

import { SessionProvider } from "next-auth/react";
import type { PropsWithChildren } from "react";

import { SessionSync } from "./session-sync";

export function AuthProvider({ children }: PropsWithChildren) {
  return (
    <SessionProvider>
      <SessionSync />
      {children}
    </SessionProvider>
  );
}
