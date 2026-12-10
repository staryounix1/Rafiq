"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { Child } from "@/lib/auth/types";

type ManagerState = "loading" | "ready" | "empty" | "error";

type IssuedCode = { childId: string; kind: "invite" | "reset"; code: string };

function mapError(message: string): string {
  if (message.includes("children_limit_reached")) return "وصلت إلى الحد الأقصى لعدد الأبناء.";
  if (message.includes("not_a_parent")) return "هذا الحساب ليس حساب ولي أمر.";
  if (message.includes("parent_suspended")) return "حسابك موقوف، تواصل مع الدعم.";
  if (message.includes("invalid_child_name")) return "اكتب اسم الطفل (حرفان على الأقل).";
  if (message.includes("child_already_linked")) return "لهذا الطفل حساب دخول بالفعل.";
  if (message.includes("child_has_no_login")) return "لم يُنشأ دخول لهذا الطفل بعد.";
  if (message.includes("not_your_child")) return "هذا الطفل ليس ضمن أبنائك.";
  if (message.includes("does not exist") || message.includes("schema cache")) {
    return "لم تُطبَّق ترحيلات الحسابات على قاعدة البيانات بعد.";
  }
  return "تعذّر إتمام العملية. أعد المحاولة.";
}

export function LinkedChildren() {
  const [children, setChildren] = useState<Child[]>([]);
  const [state, setState] = useState<ManagerState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setState("error");
      setError("قاعدة البيانات غير مهيأة في هذا الإصدار.");
      return;
    }
    const { data, error: rpcError } = await supabase.rpc("my_children");
    if (rpcError) {
      setState("error");
      setError(mapError(rpcError.message));
      return;
    }
    const rows = (data ?? []) as Child[];
    setChildren(rows);
    setState(rows.length ? "ready" : "empty");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function addChild(event: FormEvent) {
    event.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) {
      setError("اكتب اسم الطفل (حرفان على الأقل).");
      return;
    }
    setBusy("add");
    setError(null);
    setNotice(null);
    const { error: rpcError } = await supabase.rpc("add_child", {
      p_name: clean,
      p_level_id: null,
    });
    setBusy(null);
    if (rpcError) {
      setError(mapError(rpcError.message));
      return;
    }
    setName("");
    setNotice(`أُضيف ${clean}. أنشئ له رمز دعوة ليبدأ الدخول.`);
    await load();
  }

  async function issue(studentId: string, kind: "invite" | "reset") {
    setBusy(`${kind}:${studentId}`);
    setError(null);
    setNotice(null);
    const fn = kind === "invite" ? "issue_student_invite" : "issue_student_reset";
    const { data, error: rpcError } = await supabase.rpc(fn, { p_student_id: studentId });
    setBusy(null);
    if (rpcError) {
      setError(mapError(rpcError.message));
      return;
    }
    if (typeof data === "string") {
      setIssued({ childId: studentId, kind, code: data });
    }
  }

  if (state === "loading") {
    return (
      <div className="space-y-2" aria-busy="true">
        {[0, 1].map((row) => (
          <div key={row} className="h-16 animate-pulse rounded-lg bg-surface-high/60" />
        ))}
        <p className="text-[12px] text-outline">جارٍ تحميل أبنائك…</p>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="rounded-lg border border-danger-soft bg-danger-soft/40 p-4">
        <p className="text-[12.5px] leading-6 text-danger-ink">{error}</p>
        <button
          type="button"
          onClick={() => {
            setState("loading");
            void load();
          }}
          className="mt-3 inline-flex h-11 items-center gap-2 rounded-lg border border-danger-ink/30 px-4 text-[12.5px] font-bold text-danger-ink"
        >
          <Icon name="refresh" className="h-4 w-4" /> أعد المحاولة
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={addChild} className="rounded-xl border border-surface-high bg-surface p-4">
        <label htmlFor="child-name" className="block text-[12.5px] font-bold text-ink">
          إضافة طفل
        </label>
        <p className="mt-1 text-[11.5px] leading-5 text-muted">
          يظهر الطفل في حسابك مباشرة، ثم تُنشئ له رمز دعوة ليختار اسم دخول وكلمة مرور.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            id="child-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="اسم الطفل"
            autoComplete="off"
            className="h-11 min-w-0 flex-1 rounded-lg border border-surface-high bg-canvas px-3 text-[13px] text-ink outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
          />
          <button
            type="submit"
            disabled={busy === "add"}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-[13px] font-bold text-white disabled:opacity-60"
          >
            <Icon name="plus" className="h-4 w-4" />
            {busy === "add" ? "جارٍ الإضافة…" : "أضف الطفل"}
          </button>
        </div>
      </form>

      {notice ? <p className="text-[12px] leading-6 text-success-ink">{notice}</p> : null}
      {error ? <p className="text-[12px] leading-6 text-danger-ink">{error}</p> : null}

      {state === "empty" ? (
        <div className="rounded-xl border border-dashed border-surface-high p-6 text-center">
          <p className="text-[13px] font-bold text-ink">لا يوجد أبناء في حسابك بعد</p>
          <p className="mt-1 text-[12px] leading-6 text-muted">
            أضف طفلك الأول من النموذج أعلاه، ثم سلّمه رمز الدخول.
          </p>
        </div>
      ) : null}

      {children.map((child) => (
        <div key={child.id} className="rounded-xl border border-surface-high bg-surface p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft font-display text-[14px] font-bold text-brand">
              {child.full_name.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-bold text-ink">{child.full_name}</p>
              <p className="text-[11px] text-outline">
                {child.level_name ?? "بلا مستوى"} · {child.points} نقطة
                {child.login_alias ? (
                  <>
                    {" · الدخول: "}
                    <span dir="ltr">{child.login_alias}</span>
                  </>
                ) : (
                  " · بلا دخول بعد"
                )}
              </p>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                child.status === "active"
                  ? "bg-success-soft text-success-ink"
                  : "bg-danger-soft text-danger-ink"
              }`}
            >
              {child.status === "active" ? "نشط" : "موقوف"}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {!child.has_login ? (
              <button
                type="button"
                onClick={() => void issue(child.id, "invite")}
                disabled={busy === `invite:${child.id}`}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-4 text-[12.5px] font-bold text-brand disabled:opacity-60"
              >
                <Icon name="lock" className="h-4 w-4" />
                {busy === `invite:${child.id}` ? "جارٍ الإنشاء…" : "رمز دعوة للدخول"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void issue(child.id, "reset")}
                disabled={busy === `reset:${child.id}`}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-surface-high px-4 text-[12.5px] font-bold text-ink disabled:opacity-60"
              >
                <Icon name="refresh" className="h-4 w-4" />
                {busy === `reset:${child.id}` ? "جارٍ الإنشاء…" : "رمز إعادة تعيين كلمة المرور"}
              </button>
            )}
          </div>

          {issued && issued.childId === child.id ? (
            <div className="mt-3 rounded-lg border border-brand/25 bg-brand-soft/60 p-3">
              <p className="text-[11.5px] leading-5 text-ink">
                {issued.kind === "invite"
                  ? "رمز الدعوة صالح ٢٤ ساعة ولمرة واحدة. افتح منصة التلميذ على جهاز الطفل وأدخل:"
                  : "رمز إعادة التعيين صالح ٣٠ دقيقة ولمرة واحدة. افتح منصة التلميذ وأدخل:"}
              </p>
              <p
                dir="ltr"
                className="mt-2 select-all font-mono text-[22px] font-bold tracking-[0.35em] text-brand"
              >
                {issued.code}
              </p>
              <p className="mt-2 text-[11px] text-outline">
                لا تشاركه مع أحد غير الطفل. إن ضاع، أنشئ رمزاً جديداً وسيتوقف القديم.
              </p>
            </div>
          ) : null}
        </div>
      ))}

      {children.some((child) => child.status !== "active") ? (
        <p className="text-[11px] leading-6 text-danger-ink">
          الحساب الموقوف لا يستطيع الدخول إلى منصة التلميذ إلى أن تعيد الإدارة تفعيله.
        </p>
      ) : null}
    </div>
  );
}
