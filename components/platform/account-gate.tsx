"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export type PlatformRole = "teacher" | "parent" | "student";

const storageKey: Record<PlatformRole, string> = {
  teacher: "rafiq.teacher.handle",
  parent: "rafiq.parent.handle",
  student: "rafiq.student.key",
};

export type PlatformAccount = {
  role: PlatformRole;
  id: string;
  name: string;
  status: "active" | "suspended" | "pending";
  permissions: string[];
  extra?: string | null;
};

export function rememberPlatformLogin(role: PlatformRole, handle: string) {
  try {
    if (handle?.trim()) window.localStorage.setItem(storageKey[role], handle.trim());
  } catch {
    /* storage unavailable */
  }
}

export function usePlatformAccount(role: PlatformRole) {
  const [account, setAccount] = useState<PlatformAccount | null>(null);
  const [handle, setHandle] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      let stored = "";
      try {
        stored = window.localStorage.getItem(storageKey[role]) ?? "";
      } catch {
        /* ignore */
      }
      if (!stored || !supabaseConfigured) {
        if (alive) setLoading(false);
        return;
      }
      const { data, error } = await supabase.rpc("check_platform_account", {
        p_role: role,
        p_handle: stored,
      });
      if (!alive) return;
      setHandle(stored);
      setAccount(error || !data ? null : (data as PlatformAccount));
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [role]);

  return { account, handle, loading };
}

/** Confirms the account exists for a short moment, then fades out of the way. */
function VerifiedBanner({ name }: { name: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 5000);
    return () => window.clearTimeout(timer);
  }, [name]);

  if (!visible) return null;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-3">
      <div
        role="status"
        className="flex animate-rise items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-[12px] font-bold text-success-ink transition-opacity duration-500"
      >
        <Icon name="check-circle" className="h-4 w-4" />
        الحساب موثّق: {name}
      </div>
    </div>
  );
}

/** Shows whether the signed-in account is active; suspended accounts are blocked. */
export function PlatformAccountGate({ role, children }: { role: PlatformRole; children: React.ReactNode }) {
  const { account } = usePlatformAccount(role);

  if (account && account.status !== "active") {
    return (
      <div className="mx-auto w-full max-w-[520px] px-4 py-16">
        <div className="rounded-xl border border-danger-soft bg-white p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger-ink">
            <Icon name="lock" className="h-6 w-6" />
          </span>
          <h1 className="mt-3 font-display text-[18px] font-bold text-ink">الحساب موقوف</h1>
          <p className="mt-2 text-[13px] leading-7 text-muted">
            أوقفت إدارة رفيق حساب {account.name} مؤقتًا. تواصل مع الدعم لإعادة التفعيل، وتبقى بياناتك محفوظة.
          </p>
          <Link href="/" className="mt-4 inline-flex text-[13px] font-bold text-brand">
            العودة إلى الصفحة الرئيسية
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {account ? <VerifiedBanner name={account.name} /> : null}
      {children}
    </>
  );
}
