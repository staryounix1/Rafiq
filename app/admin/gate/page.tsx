"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Step = "credentials" | "password" | "done";

export default function AdminGatePage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("credentials");
  const [email, setEmail] = useState("admin@rafiq.ma");
  const [password, setPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logAttempt(ok: boolean, reason?: string) {
    try {
      await supabase.rpc("log_login_attempt", { p_email: email, p_success: ok, p_reason: reason ?? null });
    } catch {
      /* logging must never block the gate */
    }
  }

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!supabaseConfigured) {
      setError("لم تُضبط بيانات الاتصال. أعد بناء التطبيق بعد ضبط متغيرات البيئة.");
      return;
    }
    if (!email.trim() || !password) {
      setError("أدخل البريد الإداري وكلمة المرور.");
      return;
    }

    setBusy(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError || !data.user) {
        void logAttempt(false, signInError?.message ?? "invalid_credentials");
        setError(
          signInError?.message.includes("Invalid login credentials")
            ? "بيانات الدخول غير صحيحة."
            : signInError?.message.includes("Email not confirmed")
              ? "الحساب غير مؤكد."
              : "تعذّر تسجيل الدخول. تحقق من الاتصال وحاول مجددًا.",
        );
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id,is_super_admin,active,must_change_password")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || !profile || !profile.is_super_admin || !profile.active) {
        void logAttempt(false, "not_super_admin");
        await supabase.auth.signOut();
        setError("هذا الحساب لا يملك صلاحية الدخول إلى لوحة التحكم.");
        return;
      }

      void logAttempt(true);

      if (profile.must_change_password) {
        setStep("password");
        setPassword("");
        return;
      }

      await supabase.rpc("record_admin_login");
      router.replace("/admin");
    } catch {
      setError("تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مجددًا.");
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (nextPassword.length < 8) {
      setError("كلمة المرور الجديدة يجب ألا تقل عن ٨ أحرف.");
      return;
    }
    if (nextPassword !== confirmPassword) {
      setError("الكلمتان غير متطابقتين.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: nextPassword });
      if (updateError) {
        setError("تعذّر تحديث كلمة المرور: " + updateError.message);
        return;
      }
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        await supabase.from("profiles").update({ must_change_password: false }).eq("id", userData.user.id);
        await supabase.rpc("record_admin_login");
      }
      setStep("done");
      setTimeout(() => router.replace("/admin"), 900);
    } catch {
      setError("تعذّر الاتصال بالخادم. تحقّق من الشبكة وحاول مجددًا.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#00262F] px-4 py-10">
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" aria-hidden>
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full border-[40px] border-white" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full border-[40px] border-white" />
      </div>

      <div className="relative w-full max-w-[400px]">
        <div className="mb-5 flex items-center gap-3 text-white">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/20">
            <Icon name="shield" className="h-6 w-6" />
          </span>
          <div>
            <p className="font-display text-[19px] font-bold leading-tight">رفيق · التحقق الإداري</p>
            <p className="text-[11px] tracking-[0.18em] text-white/50">SECURE CONSOLE</p>
          </div>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-float sm:p-6">
          {step === "credentials" ? (
            <form onSubmit={submitCredentials} className="space-y-4" noValidate>
              <div>
                <h1 className="font-display text-[18px] font-bold text-ink">دخول مالك التطبيق</h1>
                <p className="mt-1 text-[12px] leading-6 text-outline">
                  شاشة خاصة. كل محاولة دخول تُسجَّل مع وقتها ونتيجتها، والجلسة تنتهي تلقائيًا بعد ٣٠ دقيقة من الخمول.
                </p>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-bold text-muted">البريد الإداري</span>
                <input
                  type="email"
                  autoComplete="username"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full rounded-md border border-line bg-white px-3 py-2.5 text-left text-[14px] text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  placeholder="admin@rafiq.ma"
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-bold text-muted">كلمة المرور</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-md border border-line bg-white px-3 py-2.5 text-left text-[14px] text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  required
                />
              </label>

              {error ? <p className="rounded-md border border-danger-soft bg-danger-soft/40 px-3 py-2 text-[12px] leading-6 text-danger-ink" role="alert">{error}</p> : null}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-md bg-brand text-[14px] font-bold text-white transition hover:bg-brand-mid disabled:opacity-60"
              >
                {busy ? "جارٍ التحقق…" : "تحقق ودخول"}
                <Icon name="arrow-left" className="h-4 w-4" />
              </button>
            </form>
          ) : null}

          {step === "password" ? (
            <form onSubmit={submitPassword} className="space-y-4" noValidate>
              <div>
                <h1 className="font-display text-[18px] font-bold text-ink">تعيين كلمة مرور جديدة</h1>
                <p className="mt-1 text-[12px] leading-6 text-outline">
                  هذه أول مرة تدخل فيها. اختر كلمة مرور خاصة بك قبل المتابعة إلى لوحة التحكم.
                </p>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-bold text-muted">كلمة المرور الجديدة</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  dir="ltr"
                  value={nextPassword}
                  onChange={(e) => setNextPassword(e.target.value)}
                  className="block w-full rounded-md border border-line px-3 py-2.5 text-left text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-bold text-muted">تأكيد كلمة المرور</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  dir="ltr"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="block w-full rounded-md border border-line px-3 py-2.5 text-left text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  required
                />
              </label>

              {error ? <p className="rounded-md border border-danger-soft bg-danger-soft/40 px-3 py-2 text-[12px] leading-6 text-danger-ink" role="alert">{error}</p> : null}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full min-h-[44px] items-center justify-center rounded-md bg-brand text-[14px] font-bold text-white transition hover:bg-brand-mid disabled:opacity-60"
              >
                {busy ? "جارٍ الحفظ…" : "حفظ ومتابعة"}
              </button>
            </form>
          ) : null}

          {step === "done" ? (
            <div className="py-6 text-center">
              <Icon name="check-circle" className="mx-auto h-10 w-10 text-success-ink" />
              <p className="mt-2 font-display text-[17px] font-bold text-ink">تم تأمين الحساب</p>
              <p className="text-[12px] text-outline">جارٍ فتح لوحة التحكم…</p>
            </div>
          ) : null}
        </div>

        <p className="mt-4 text-center text-[11px] text-white/45">
          هذه الصفحة غير مرتبطة بأي زر في واجهات التطبيق العادية.
        </p>
      </div>
    </main>
  );
}
