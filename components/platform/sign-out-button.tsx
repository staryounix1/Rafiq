"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { useAuth } from "@/lib/auth/session";

export function SignOutButton({
  redirectTo,
  label = "تسجيل الخروج",
  className = "btn-ghost w-full text-danger",
}: {
  redirectTo: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await signOut();
        router.replace(redirectTo);
      }}
      className={`${className} disabled:opacity-60`}
    >
      <Icon name="logout" size={16} />
      {busy ? "جارٍ تسجيل الخروج…" : label}
    </button>
  );
}
