"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { Child, ChildLevelOption } from "@/lib/auth/types";

type ManagerState = "loading" | "ready" | "empty" | "error";
type LevelsState = "loading" | "ready" | "error";
type DialogMode = { kind: "add" } | { kind: "edit"; child: Child };

type IssuedCode = { childId: string; kind: "invite" | "reset"; code: string };

function mapError(message: string): string {
  if (message.includes("children_limit_reached")) return "وصلت إلى الحد الأقصى لعدد الأبناء.";
  if (message.includes("not_a_parent")) return "هذا الحساب ليس حساب ولي أمر.";
  if (message.includes("parent_suspended")) return "حسابك موقوف، تواصل مع الدعم.";
  if (message.includes("invalid_child_name")) return "اكتب اسم الطفل (حرفان على الأقل).";
  if (message.includes("child_already_linked")) return "لهذا الطفل حساب دخول بالفعل.";
  if (message.includes("child_has_no_login")) return "لم يُنشأ دخول لهذا الطفل بعد.";
  if (message.includes("not_your_child")) return "هذا الطفل ليس ضمن أبنائك.";
  if (message.includes("child_not_found")) return "لم يُعثر على هذا الطفل في حسابك.";
  if (message.includes("invalid_level")) return "هذا المستوى غير متاح. اختر مستوى من القائمة.";
  if (message.includes("does not exist") || message.includes("schema cache")) {
    return "لم تُطبَّق ترحيلات الحسابات على قاعدة البيانات بعد.";
  }
  return "تعذّر إتمام العملية. أعد المحاولة.";
}

export function LinkedChildren() {
  const [children, setChildren] = useState<Child[]>([]);
  const [state, setState] = useState<ManagerState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [access, setAccess] = useState<{ childId: string; code: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [levels, setLevels] = useState<ChildLevelOption[]>([]);
  const [levelsState, setLevelsState] = useState<LevelsState>("loading");
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [formName, setFormName] = useState("");
  const [formLevel, setFormLevel] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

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

  const loadLevels = useCallback(async () => {
    if (!supabaseConfigured) {
      setLevelsState("error");
      return;
    }
    setLevelsState("loading");
    const { data, error: rpcError } = await supabase.rpc("child_level_options");
    if (rpcError) {
      setLevels([]);
      setLevelsState("error");
      return;
    }
    setLevels((data ?? []) as ChildLevelOption[]);
    setLevelsState("ready");
  }, []);

  useEffect(() => {
    void load();
    void loadLevels();
  }, [load, loadLevels]);

  useEffect(() => {
    if (!dialog) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && busy !== "save") setDialog(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dialog, busy]);

  function openAdd() {
    setFormName("");
    setFormLevel("");
    setFormError(null);
    setDialog({ kind: "add" });
    if (levelsState === "error") void loadLevels();
  }

  function openEdit(child: Child) {
    setFormName(child.full_name);
    setFormLevel(child.level_id ?? "");
    setFormError(null);
    setDialog({ kind: "edit", child });
    if (levelsState === "error") void loadLevels();
  }

  async function saveChild(event: FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    const clean = formName.trim();
    if (dialog.kind === "add" && clean.length < 2) {
      setFormError("اكتب اسم الطفل (حرفان على الأقل).");
      return;
    }
    setBusy("save");
    setFormError(null);
    setError(null);
    setNotice(null);
    const levelId = formLevel || null;
    const { error: rpcError } =
      dialog.kind === "add"
        ? await supabase.rpc("add_child", { p_name: clean, p_level_id: levelId })
        : await supabase.rpc("set_child_level", {
            p_child_id: dialog.child.id,
            p_level_id: levelId,
          });
    setBusy(null);
    if (rpcError) {
      setFormError(mapError(rpcError.message));
      return;
    }
    setNotice(
      dialog.kind === "add"
        ? `أُضيف ${clean}. أنشئ له رمز دعوة ليبدأ الدخول.`
        : `حُدِّث مستوى ${dialog.child.full_name}.`,
    );
    setDialog(null);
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

  // The child's standing code: the only thing they need to enter, and the parent
  // is the only one who can read or replace it.
  async function showCode(childId: string) {
    setBusy(`code:${childId}`);
    setError(null);
    setNotice(null);
    const { data, error: rpcError } = await supabase.rpc("child_access_code", { p_child: childId });
    setBusy(null);
    if (rpcError) {
      setError(mapError(rpcError.message));
      return;
    }
    if (typeof data === "string") setAccess({ childId, code: data });
  }

  async function rotateCode(childId: string) {
    setBusy(`code:${childId}`);
    setError(null);
    setNotice(null);
    const { data, error: rpcError } = await supabase.rpc("rotate_child_access_code", {
      p_child: childId,
    });
    setBusy(null);
    if (rpcError) {
      setError(mapError(rpcError.message));
      return;
    }
    if (typeof data === "string") {
      setAccess({ childId, code: data });
      setNotice("تغيّر رمز الدخول، والرمز السابق لم يعد يفتح الحساب.");
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice("نُسخ الرمز.");
    } catch {
      setNotice("انسخ الرمز يدوياً.");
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-high bg-surface p-4">
        <div className="min-w-0">
          <p className="text-[12.5px] font-bold text-ink">أبناؤك</p>
          <p className="mt-1 text-[11.5px] leading-5 text-muted">
            أضف طفلًا وحدّد مستواه الدراسي ليظهر له مقرره، ويمكنك تعديل المستوى في أي وقت.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-[13px] font-bold text-white"
        >
          <Icon name="plus" className="h-4 w-4" />
          إضافة طفل
        </button>
      </div>

      {notice ? <p className="text-[12px] leading-6 text-success-ink">{notice}</p> : null}
      {error ? <p className="text-[12px] leading-6 text-danger-ink">{error}</p> : null}

      {state === "empty" ? (
        <div className="rounded-xl border border-dashed border-surface-high p-6 text-center">
          <p className="text-[13px] font-bold text-ink">لا يوجد أبناء في حسابك بعد</p>
          <p className="mt-1 text-[12px] leading-6 text-muted">
            أضف طفلك الأول من زر «إضافة طفل» أعلاه، ثم سلّمه رمز الدخول.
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
                  " · الدخول بالرمز"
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

          <div className="mt-3 rounded-lg border border-brand/25 bg-brand-soft/40 p-3">
            {access && access.childId === child.id ? (
              <>
                <p className="text-[11.5px] leading-5 text-ink">
                  رمز دخول التلميذ — يكتبه في منصة التلميذ وحده، بلا كلمة مرور:
                </p>
                <p
                  dir="ltr"
                  className="mt-2 select-all font-mono text-[22px] font-bold tracking-[0.35em] text-brand"
                >
                  {access.code}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyCode(access.code)}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-surface-high bg-surface px-3 text-[12px] font-bold text-ink"
                  >
                    <Icon name="copy" className="h-4 w-4" />
                    نسخ الرمز
                  </button>
                  <button
                    type="button"
                    onClick={() => void rotateCode(child.id)}
                    disabled={busy === `code:${child.id}`}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-surface-high bg-surface px-3 text-[12px] font-bold text-ink disabled:opacity-60"
                  >
                    <Icon name="refresh" className="h-4 w-4" />
                    {busy === `code:${child.id}` ? "جارٍ التبديل…" : "تبديل الرمز"}
                  </button>
                </div>
                <p className="mt-2 text-[11px] leading-5 text-outline">
                  عند تبديله يتوقف الرمز القديم فوراً؛ التقدّم والدخول يبقيان كما هما.
                </p>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void showCode(child.id)}
                disabled={busy === `code:${child.id}`}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-brand/30 bg-surface px-3 text-[12.5px] font-bold text-brand disabled:opacity-60"
              >
                <Icon name="lock" className="h-4 w-4" />
                {busy === `code:${child.id}` ? "جارٍ العرض…" : "عرض رمز دخول التلميذ"}
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openEdit(child)}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-surface-high px-4 text-[12.5px] font-bold text-ink"
            >
              <Icon name="pencil" className="h-4 w-4" />
              تعديل المستوى
            </button>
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

      {dialog ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && busy !== "save") setDialog(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="child-dialog-title"
            className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl border border-surface-high bg-surface p-5 pb-6 sm:max-w-md sm:rounded-2xl sm:pb-5"
          >
            <h2 id="child-dialog-title" className="text-[14px] font-bold text-ink">
              {dialog.kind === "add" ? "إضافة طفل" : `تعديل مستوى ${dialog.child.full_name}`}
            </h2>
            <form onSubmit={saveChild} className="mt-4 space-y-4">
              {dialog.kind === "add" ? (
                <div>
                  <label
                    htmlFor="child-dialog-name"
                    className="block text-[12px] font-bold text-ink"
                  >
                    اسم الطفل
                  </label>
                  <input
                    id="child-dialog-name"
                    value={formName}
                    onChange={(event) => setFormName(event.target.value)}
                    placeholder="اسم الطفل"
                    autoComplete="off"
                    autoFocus
                    className="mt-1 h-11 w-full rounded-lg border border-surface-high bg-canvas px-3 text-[13px] text-ink outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                  />
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="child-dialog-level"
                  className="block text-[12px] font-bold text-ink"
                >
                  المستوى الدراسي
                </label>
                <select
                  id="child-dialog-level"
                  value={formLevel}
                  onChange={(event) => setFormLevel(event.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-surface-high bg-canvas px-3 text-[13px] text-ink outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                >
                  <option value="">بلا مستوى</option>
                  {levels.map((level) => (
                    <option key={level.id} value={level.id}>
                      {level.stage ? `${level.name} — ${level.stage}` : level.name}
                    </option>
                  ))}
                </select>
                {levelsState === "loading" ? (
                  <p className="mt-1 text-[11px] leading-5 text-outline">جارٍ تحميل المستويات…</p>
                ) : null}
                {levelsState === "error" ? (
                  <p className="mt-1 text-[11px] leading-5 text-danger-ink">
                    تعذّر تحميل قائمة المستويات. يمكنك الحفظ بلا مستوى وتعديله لاحقًا.
                  </p>
                ) : null}
                <p className="mt-2 text-[11px] leading-5 text-outline">
                  {formLevel
                    ? "المستوى يحدّد المقرر الذي يراه الطفل في منصته."
                    : "بلا مستوى: لن يرى الطفل مقررًا حتى تحدّد مستواه."}
                </p>
              </div>

              {dialog.kind === "edit" ? (
                <p className="rounded-lg border border-warning-soft bg-warning-soft/60 p-3 text-[11.5px] leading-6 text-warning-ink">
                  تغيير المستوى يغيّر المقرر الظاهر للطفل. تقدّمه في المستوى القديم يبقى محفوظًا
                  ولا يُحذف.
                </p>
              ) : null}

              {formError ? (
                <p className="text-[12px] leading-6 text-danger-ink">{formError}</p>
              ) : null}

              <div className="flex flex-col gap-2 sm:flex-row-reverse">
                <button
                  type="submit"
                  disabled={busy === "save"}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-[13px] font-bold text-white disabled:opacity-60"
                >
                  {busy === "save" ? "جارٍ الحفظ…" : "حفظ"}
                </button>
                <button
                  type="button"
                  onClick={() => setDialog(null)}
                  disabled={busy === "save"}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-lg border border-surface-high px-5 text-[13px] font-bold text-ink disabled:opacity-60"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
