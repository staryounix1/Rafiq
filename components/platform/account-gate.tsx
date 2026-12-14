"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Logo } from "@/components/logo";
import { Skeleton, cn } from "@/components/ui";
import { AccountOnboarding } from "@/components/platform/account-onboarding";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { useAuth } from "@/lib/auth/session";
import type { PlatformRole } from "@/lib/auth/types";

export const LOGIN_PATH: Record<PlatformRole, string> = {
  parent: "/parent/login",
  student: "/student/login",
  teacher: "/teacher/login",
};

export const PLATFORM_NAME: Record<PlatformRole, string> = {
  parent: "منصة ولي الأمر",
  student: "منصة التلميذ",
  teacher: "منصة المعلم",
};

/** The signed-in account for one platform, or null while it loads or belongs to another role. */
export function usePlatformAccount(role: PlatformRole) {
  const { account, accountLoading, state } = useAuth();
  const mine = account && account.role === role ? account : null;
  return {
    account: mine,
    handle: mine ? (mine.alias ?? mine.email ?? null) : null,
    loading: state === "loading" || accountLoading,
  };
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10 sm:px-6">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        {children}
      </div>
    </div>
  );
}

function Panel({
  icon,
  tone = "brand",
  title,
  body,
  actions,
}: {
  icon: string;
  tone?: "brand" | "danger" | "warning";
  title: string;
  body: string;
  actions?: ReactNode;
}) {
  const toneClass =
    tone === "danger"
      ? "bg-danger-soft text-danger-ink"
      : tone === "warning"
        ? "bg-warning-soft text-warning-ink"
        : "bg-brand-soft text-brand";
  return (
    <div className="card text-center" role={tone === "brand" ? undefined : "status"}>
      <span className={cn("icon-bubble mx-auto h-12 w-12", toneClass)}>
        <Icon name={icon} size={24} />
      </span>
      <h1 className="mt-4 font-display text-[19px] font-bold leading-snug text-ink">{title}</h1>
      <p className="mx-auto mt-2 max-w-[42ch] text-[13px] leading-6 text-muted">{body}</p>
      {actions ? <div className="mt-5 flex flex-col gap-2">{actions}</div> : null}
    </div>
  );
}

export function PlatformAccountGate({
  role,
  children,
}: {
  role: PlatformRole;
  children: ReactNode;
}) {
  const router = useRouter();
  const { state, account, accountLoading, accountError, reloadAccount, signOut } = useAuth();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (state !== "signed-in" || account || !supabaseConfigured) return;
    let alive = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (alive) setEmail(data.user?.email ?? null);
    });
    return () => {
      alive = false;
    };
  }, [state, account]);

  useEffect(() => {
    if (state === "signed-out") {
      router.replace(LOGIN_PATH[role]);
    }
  }, [state, role, router]);

  if (state === "loading" || (state === "signed-in" && accountLoading)) {
    return (
      <div className="min-h-dvh bg-canvas px-4 py-10 sm:px-6" aria-busy="true" aria-live="polite">
        <div className="mx-auto w-full max-w-[440px] space-y-3">
          <Skeleton className="h-10 w-28 rounded-xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
          <p className="pt-1 text-center text-[12px] text-outline">جارٍ التحقق من جلستك…</p>
        </div>
      </div>
    );
  }

  if (state === "unconfigured") {
    return (
      <Shell>
        <Panel
          icon="warning"
          tone="warning"
          title="هذه النسخة بلا اتصال"
          body="لم تُضبط بيانات قاعدة البيانات في هذه النسخة، لذلك لا يمكن تسجيل الدخول."
        />
      </Shell>
    );
  }

  if (state === "signed-out") {
    return (
      <Shell>
        <Panel
          icon="lock"
          title="تحتاج إلى تسجيل الدخول"
          body="للعودة إلى حسابك، سجّل الدخول من صفحة الدخول."
          actions={
            <Link href={LOGIN_PATH[role]} className="btn-primary w-full">
              تسجيل الدخول
            </Link>
          }
        />
      </Shell>
    );
  }

  if (accountError) {
    return (
      <Shell>
        <Panel
          icon="warning"
          tone="danger"
          title="تعذّر تحميل الحساب"
          body={accountError}
          actions={
            <>
              <button type="button" onClick={() => void reloadAccount()} className="btn-primary w-full">
                <Icon name="refresh" size={16} /> أعد المحاولة
              </button>
              <button type="button" onClick={() => void signOut()} className="btn-secondary w-full">
                تسجيل الخروج
              </button>
            </>
          }
        />
      </Shell>
    );
  }

  if (!account) {
    return (
      <Shell>
        <AccountOnboarding
          role={role}
          email={email}
          onClaimed={reloadAccount}
          onSignOut={signOut}
        />
      </Shell>
    );
  }

  if (account.role !== role) {
    return (
      <Shell>
        <Panel
          icon="warning"
          tone="warning"
          title="هذا الحساب لمنصة أخرى"
          body={`سجّلت الدخول بحساب ${PLATFORM_NAME[account.role]}، وهذه ${PLATFORM_NAME[role]}. افتح منصتك من الزر أدناه.`}
          actions={
            <>
              <Link href={`/${account.role}`} className="btn-primary w-full">
                افتح {PLATFORM_NAME[account.role]}
              </Link>
              <button type="button" onClick={() => void signOut()} className="btn-secondary w-full">
                تسجيل الخروج
              </button>
            </>
          }
        />
      </Shell>
    );
  }

  if (account.status === "pending") {
    return (
      <Shell>
        <Panel
          icon="clock"
          tone="warning"
          title="حسابك قيد المراجعة"
          body="أُنشئ حسابك بنجاح، وينتظر تفعيل الإدارة قبل عرض بيانات منصتك. ستصلك رسالة عند التفعيل."
          actions={
            <button type="button" onClick={() => void signOut()} className="btn-secondary w-full">
              تسجيل الخروج
            </button>
          }
        />
      </Shell>
    );
  }

  if (account.status === "suspended") {
    return (
      <Shell>
        <Panel
          icon="lock"
          tone="danger"
          title="الحساب موقوف"
          body="أوقفت الإدارة هذا الحساب. راجع إدارة المنصة لمعرفة السبب وإعادة التفعيل."
          actions={
            <button type="button" onClick={() => void signOut()} className="btn-secondary w-full">
              تسجيل الخروج
            </button>
          }
        />
      </Shell>
    );
  }

  return <>{children}</>;
}
