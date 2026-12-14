"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { PlatformRole } from "@/lib/auth/types";

const ROLE_CARDS: { key: PlatformRole; label: string; desc: string; icon: string; home: string }[] = [
  { key: "parent", label: "ولي أمر", desc: "تابع أبناءك ودروسهم وتقاريرهم.", icon: "users", home: "/parent" },
  { key: "student", label: "تلميذ", desc: "ادخل دروسك واختبر نفسك.", icon: "cap", home: "/student" },
  { key: "teacher", label: "أستاذ", desc: "حضّر الدروس وتابع صفوفك.", icon: "school", home: "/teacher" },
];

const REFUSALS: Record<string, string> = {
  not_signed_in: "انتهت الجلسة. سجّل الدخول من جديد.",
  invalid_role: "اختر دورًا من الأدوار الثلاثة.",
  invalid_name: "اكتب اسمك كما تريد أن يظهر (حرفان على الأقل).",
  invalid_level: "اختر المستوى الدراسي.",
  email_not_confirmed: "لم يُؤكَّد بريدك بعد. افتح رابط التأكيد ثم عد.",
  user_not_found: "لم نجد حساب الدخول. سجّل الخروج ثم الدخول من جديد.",
  already_linked: "حسابك مرتبط بالفعل، أعد تحميل الصفحة.",
  email_conflict:
    "هذا البريد مسجَّل في صف منصة قائم بلا حساب دخول. اتركه للإدارة لتربطه لك من لوحة المستخدمين، أو تواصل مع الدعم.",
};

type Level = { id: string; name: string; stage: string | null };

export function AccountOnboarding({
  role,
  email,
  onClaimed,
  onSignOut,
}: {
  role: PlatformRole;
  email: string | null;
  onClaimed: () => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<PlatformRole>(role);
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  const [levels, setLevels] = useState<Level[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName((current) => current || (email ? email.split("@")[0] : ""));
  }, [email]);

  useEffect(() => {
    if (picked !== "student" || levels.length > 0 || !supabaseConfigured) return;
    (async () => {
      const { data } = await supabase.rpc("child_level_options");
      setLevels(((data ?? []) as Level[]).filter((item) => item.id));
    })();
  }, [picked, levels.length]);

  async function claim() {
    if (busy) return;
    if (name.trim().length < 2) {
      setError(REFUSALS.invalid_name);
      return;
    }
    if (picked === "student" && !level) {
      setError(REFUSALS.invalid_level);
      return;
    }

    setBusy(true);
    setError(null);
    const { data, error: callError } = await supabase.rpc("claim_platform_account", {
      p_role: picked,
      p_full_name: name.trim(),
      p_level_id: picked === "student" ? level : null,
    });

    if (callError) {
      setBusy(false);
      const missing =
        callError.code === "PGRST202" || /could not find the function/i.test(callError.message ?? "");
      setError(missing ? "خدمة ربط الحساب لم تُفعَّل بعد على الخادم. تواصل مع الدعم." : callError.message);
      return;
    }

    const result = (data ?? {}) as { ok?: boolean; error?: string; role?: string };
    if (!result.ok) {
      setBusy(false);
      setError(REFUSALS[result.error ?? ""] ?? `تعذّر الربط (${result.error ?? "خطأ غير معروف"}).`);
      return;
    }

    await onClaimed();
    const target = ROLE_CARDS.find((card) => card.key === (result.role ?? picked))?.home ?? "/";
    router.replace(target);
  }

  return (
    <div className="w-full max-w-[440px] rounded-xl border border-line bg-white p-6 shadow-soft sm:p-7">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
        <Icon name="user-plus" size={22} />
      </span>

      <h1 className="mt-4 font-display text-[22px] font-bold leading-tight text-ink">أكمل ربط حسابك</h1>
      <p className="mt-1.5 text-[13.5px] leading-7 text-muted">
        دخلت بنجاح، لكن حسابك ليس له صف منصة بعد. اختر من أنت، ونربطه الآن فيعمل مباشرة.
      </p>

      {email ? (
        <p className="mt-3 inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-surface-low px-3 py-1 text-[11.5px] font-bold text-muted" dir="ltr">
          <Icon name="mail" size={13} />
          {email}
        </p>
      ) : null}

      <div className="mt-5 space-y-2" role="radiogroup" aria-label="اختر دورك">
        {ROLE_CARDS.map((card) => {
          const active = picked === card.key;
          return (
            <button
              key={card.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setPicked(card.key);
                setError(null);
              }}
              className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-right transition ${
                active
                  ? "border-brand bg-brand-soft/60"
                  : "border-line bg-white hover:border-brand-tint hover:bg-surface-low"
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  active ? "bg-brand text-white" : "bg-surface-low text-muted"
                }`}
              >
                <Icon name={card.icon} size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-bold text-ink">{card.label}</span>
                <span className="mt-0.5 block text-[11.5px] leading-5 text-outline">{card.desc}</span>
              </span>
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  active ? "border-brand bg-brand text-white" : "border-line"
                }`}
                aria-hidden
              >
                {active ? <Icon name="check" size={12} /> : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        <label className="label" htmlFor="claim-name">
          الاسم الظاهر
        </label>
        <input
          id="claim-name"
          className="field"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="مثال: أحمد بن سالم"
          autoComplete="name"
          minLength={2}
          maxLength={60}
        />
      </div>

      {picked === "student" ? (
        <div className="mt-3">
          <label className="label" htmlFor="claim-level">
            المستوى الدراسي
          </label>
          <select
            id="claim-level"
            className="field"
            value={level}
            onChange={(event) => setLevel(event.target.value)}
          >
            <option value="">— اختر المستوى —</option>
            {levels.map((item) => (
              <option key={item.id} value={item.id}>
                {item.stage ? `${item.stage} · ${item.name}` : item.name}
              </option>
            ))}
          </select>
          {levels.length === 0 ? (
            <p className="mt-1.5 text-[11px] text-outline">تُحمَّل المستويات من قاعدة البيانات، انتظر لحظة.</p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-[12px] leading-6 text-danger-ink" role="alert">
          {error}
        </p>
      ) : null}

      <button type="button" onClick={() => void claim()} disabled={busy} className="btn-primary mt-5 w-full">
        {busy ? "جارٍ الربط…" : "اربط حسابي وابدأ"}
      </button>
      <button type="button" onClick={() => void onSignOut()} className="btn-secondary mt-2 w-full" disabled={busy}>
        تسجيل الخروج
      </button>

      <p className="mt-4 text-center text-[11px] leading-5 text-outline">
        تلميذ؟ اربط حسابك بمستواك، أو اطلب من ولي أمرك رمز الدعوة. الأستاذ ينتظر موافقة الإدارة بعد الربط.
      </p>
    </div>
  );
}
