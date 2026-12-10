"use client";

import { useAuth } from "@/lib/auth/session";

/** The signed-in person's first name, with a neutral fallback while the session loads. */
export function AccountFirstName({ fallback = "بك" }: { fallback?: string }) {
  const { account } = useAuth();
  const first = account?.name?.trim().split(/\s+/)[0];
  return <>{first || fallback}</>;
}
