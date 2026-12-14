"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { Child, ChildLevelOption } from "@/lib/auth/types";

type Sheet =
  | { kind: "add" }
  | { kind: "edit"; child: Child }
  | { kind: "manage"; child: Child; levelKnown: boolean }
  | { kind: "invite"; child: Child | null }
  | { kind: "access"; child: Child };

type ManageFallback = { full_name: string; level_name: string | null; points: number };

type ChildActions = {
  openAdd: () => void;
  openInvite: () => void;
  openManage: (childId: string, fallback?: ManageFallback) => void;
};

const ChildActionsContext = createContext<ChildActions | null>(null);

export function useChildActions(): ChildActions {
  const value = useContext(ChildActionsContext);
  if (!value) throw new Error("useChildActions must be used inside ChildActionsProvider");
  return value;
}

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

export function ChildActionsProvider({
  children,
  onChange,
}: {
  children: ReactNode;
  onChange?: () => void;
}) {
  const [kids, setKids] = useState<Child[]>([]);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [levels, setLevels] = useState<ChildLevelOption[]>([]);
  const [levelsState, setLevelsState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [formName, setFormName] = useState("");
  const [formLevel, setFormLevel] = useState("");

  const loadKids = useCallback(async () => {
    if (!supabaseConfigured) return [] as Child[];
    const { data } = await supabase.rpc("my_children");
    const rows = (data ?? []) as Child[];
    setKids(rows);
    return rows;
  }, []);

  const loadLevels = useCallback(async () => {
    if (!supabaseConfigured) {
      setLevelsState("error");
      return;
    }
    setLevelsState("loading");
    const { data, error } = await supabase.rpc("child_level_options");
    if (error) {
      setLevels([]);
      setLevelsState("error");
      return;
    }
    setLevels((data ?? []) as ChildLevelOption[]);
    setLevelsState("ready");
  }, []);

  useEffect(() => {
    void loadKids();
  }, [loadKids]);

  const reset = useCallback(() => {
    setMessage(null);
    setFailure(null);
    setCode(null);
  }, []);

  const close = useCallback(() => {
    if (busy) return;
    setSheet(null);
    reset();
  }, [busy, reset]);

  useEffect(() => {
    if (!sheet) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [sheet, close]);

  const openAdd = useCallback(() => {
    reset();
    setFormName("");
    setFormLevel("");
    setSheet({ kind: "add" });
    if (levelsState !== "ready") void loadLevels();
  }, [levelsState, loadLevels, reset]);

  const openInvite = useCallback(async () => {
    reset();
    const rows = kids.length ? kids : await loadKids();
    setSheet({ kind: "invite", child: rows.length === 1 ? rows[0] : null });
  }, [kids, loadKids, reset]);

  const openManage = useCallback(
    async (childId: string, fallback?: ManageFallback) => {
      reset();
      const rows = kids.length ? kids : await loadKids();
      const found = rows.find((row) => row.id === childId);
      const child: Child = found ?? {
        id: childId,
        full_name: fallback?.full_name ?? "",
        status: "active",
        points: fallback?.points ?? 0,
        level_id: null,
        level_name: fallback?.level_name ?? null,
        linked_at: null,
        last_active_at: null,
        login_alias: null,
        has_login: false,
      };
      setSheet({ kind: "manage", child, levelKnown: Boolean(found) });
    },
    [kids, loadKids, reset],
  );

  async function saveChild(event: FormEvent) {
    event.preventDefault();
    if (!sheet || (sheet.kind !== "add" && sheet.kind !== "edit")) return;
    const clean = formName.trim();
    if (sheet.kind === "add" && clean.length < 2) {
      setFailure("اكتب اسم الطفل (حرفان على الأقل).");
      return;
    }
    setBusy("save");
    setFailure(null);
    setMessage(null);
    const levelId = formLevel || null;
    const { error } = await supabase.rpc(
      sheet.kind === "add" ? "add_child" : "set_child_level",
      sheet.kind === "add"
        ? { p_name: clean, p_level_id: levelId }
        : { p_child_id: sheet.child.id, p_level_id: levelId },
    );
    setBusy(null);
    if (error) {
      setFailure(mapError(error.message));
      return;
    }
    setSheet(null);
    reset();
    await loadKids();
    onChange?.();
  }

  async function runCode(child: Child, kind: "invite" | "reset") {
    setBusy(kind);
    setFailure(null);
    setMessage(null);
    const { data, error } = await supabase.rpc(
      kind === "invite" ? "issue_student_invite" : "issue_student_reset",
      { p_student_id: child.id },
    );
    setBusy(null);
    if (error) {
      setFailure(mapError(error.message));
      return;
    }
    if (typeof data === "string") setCode(data);
  }

  async function showAccess(child: Child) {
    setBusy("access");
    setFailure(null);
    setMessage(null);
    const { data, error } = await supabase.rpc("child_access_code", { p_child: child.id });
    setBusy(null);
    if (error) {
      setFailure(mapError(error.message));
      return;
    }
    if (typeof data === "string") setCode(data);
  }

  async function rotateAccess(child: Child) {
    setBusy("rotate");
    setFailure(null);
    setMessage(null);
    const { data, error } = await supabase.rpc("rotate_child_access_code", { p_child: child.id });
    setBusy(null);
    if (error) {
      setFailure(mapError(error.message));
      return;
    }
    if (typeof data === "string") {
      setCode(data);
      setMessage("تغيّر رمز الدخول، والرمز السابق لم يعد يفتح الحساب.");
    }
  }

  async function copyCode(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("نُسخ الرمز.");
    } catch {
      setMessage("انسخ الرمز يدوياً.");
    }
  }

  const actions = useMemo<ChildActions>(
    () => ({ openAdd, openInvite, openManage }),
    [openAdd, openInvite, openManage],
  );

  return (
    <ChildActionsContext.Provider value={actions}>
      {children}
      {sheet ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-warm-ink/45 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="إدارة حسابات الأبناء"
        >
          <button
            type="button"
            aria-label="إغلاق"
            onClick={close}
            className="absolute inset-0 cursor-default"
          />
          <div className="relative z-10 max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-warm-card px-4 pb-6 pt-3 shadow-float sm:rounded-3xl sm:p-6">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-warm-line sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-[16px] font-bold leading-7 text-warm-ink">
                {sheet.kind === "add"
                  ? "إضافة طفل جديد"
                  : sheet.kind === "edit"
                    ? "تعديل المستوى الدراسي"
                    : sheet.kind === "manage"
                      ? sheet.child.full_name
                      : sheet.kind === "invite"
                        ? "دعوة ربط حساب"
                        : "رمز دخول الطفل"}
              </h2>
              <button
                type="button"
                onClick={close}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-warm-line text-warm-muted"
                aria-label="إغلاق"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            {message ? (
              <p className="mt-3 rounded-xl bg-warm-mint-soft px-3 py-2 text-[12px] leading-6 text-warm-forest">
                {message}
              </p>
            ) : null}
            {failure ? (
              <p className="mt-3 rounded-xl bg-[#FCEEEC] px-3 py-2 text-[12px] leading-6 text-[#8C2B20]">
                {failure}
              </p>
            ) : null}

            {sheet.kind === "add" || sheet.kind === "edit" ? (
              <form onSubmit={saveChild} className="mt-3 space-y-3">
                {sheet.kind === "add" ? (
                  <div>
                    <label htmlFor="warm-child-name" className="block text-[12px] font-bold text-warm-ink">
                      اسم الطفل
                    </label>
                    <input
                      id="warm-child-name"
                      value={formName}
                      onChange={(event) => setFormName(event.target.value)}
                      placeholder="اسم الطفل"
                      autoComplete="off"
                      className="mt-1 h-11 w-full rounded-xl border border-warm-line bg-warm-bg px-3 text-[13px] text-ink outline-none focus-visible:border-warm-forest focus-visible:ring-2 focus-visible:ring-warm-forest/20"
                    />
                  </div>
                ) : (
                  <p className="text-[12px] leading-6 text-warm-muted">
                    تغيير المستوى يغيّر المقرر الظاهر للطفل، وتقدّمه السابق يبقى محفوظًا.
                  </p>
                )}
                <div>
                  <label htmlFor="warm-child-level" className="block text-[12px] font-bold text-warm-ink">
                    المستوى الدراسي
                  </label>
                  <select
                    id="warm-child-level"
                    value={formLevel}
                    onChange={(event) => setFormLevel(event.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-warm-line bg-warm-bg px-3 text-[13px] text-ink outline-none focus-visible:border-warm-forest focus-visible:ring-2 focus-visible:ring-warm-forest/20"
                  >
                    <option value="">بلا مستوى</option>
                    {levels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.stage ? `${level.name} — ${level.stage}` : level.name}
                      </option>
                    ))}
                  </select>
                  {levelsState === "loading" ? (
                    <p className="mt-1 text-[11px] leading-5 text-warm-muted">جارٍ تحميل المستويات…</p>
                  ) : null}
                  {levelsState === "error" ? (
                    <p className="mt-1 text-[11px] leading-5 text-[#8C2B20]">
                      تعذّر تحميل المستويات. يمكنك الحفظ بلا مستوى وتعديله لاحقًا.
                    </p>
                  ) : null}
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={busy === "save"}
                    className="h-11 flex-1 rounded-xl bg-warm-forest text-[13px] font-bold text-white disabled:opacity-60"
                  >
                    {busy === "save" ? "جارٍ الحفظ…" : "حفظ"}
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    disabled={busy === "save"}
                    className="h-11 flex-1 rounded-xl border border-warm-line text-[13px] font-bold text-warm-ink disabled:opacity-60"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            ) : null}

            {sheet.kind === "manage" ? (
              <div className="mt-3 space-y-2">
                <p className="text-[12px] leading-6 text-warm-muted">
                  {sheet.child.level_name ?? "بلا مستوى"} · {sheet.child.points} نقطة
                  {sheet.child.login_alias ? (
                    <>
                      {" · الدخول: "}
                      <span dir="ltr">{sheet.child.login_alias}</span>
                    </>
                  ) : null}
                </p>
                {sheet.levelKnown ? (
                  <button
                    type="button"
                    onClick={() => {
                      reset();
                      setFormName(sheet.child.full_name);
                      setFormLevel(sheet.child.level_id ?? "");
                      setSheet({ kind: "edit", child: sheet.child });
                      if (levelsState !== "ready") void loadLevels();
                    }}
                    className="flex min-h-12 w-full items-center justify-between rounded-xl border border-warm-line bg-warm-bg px-3 text-[13px] font-bold text-warm-ink"
                  >
                    تعديل المستوى الدراسي
                    <Icon name="pencil" size={16} className="text-warm-forest" />
                  </button>
                ) : (
                  <p className="rounded-xl border border-dashed border-warm-line px-3 py-2 text-[11.5px] leading-5 text-warm-muted">
                    تعذّر تحميل مستوى الطفل الآن، فأُخفي تعديل المستوى. أعد فتح الشاشة لاحقًا.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setSheet({ kind: "access", child: sheet.child });
                    void showAccess(sheet.child);
                  }}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-warm-line bg-warm-bg px-3 text-[13px] font-bold text-warm-ink"
                >
                  رمز دخول الطفل
                  <Icon name="lock" size={16} className="text-warm-forest" />
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void runCode(sheet.child, "invite")}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-warm-line bg-warm-bg px-3 text-[13px] font-bold text-warm-ink disabled:opacity-60"
                >
                  دعوة ربط حساب
                  <Icon name="qr" size={16} className="text-warm-forest" />
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void rotateAccess(sheet.child)}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-warm-line bg-warm-bg px-3 text-[13px] font-bold text-warm-ink disabled:opacity-60"
                >
                  إعادة تعيين رمز الدخول
                  <Icon name="refresh" size={16} className="text-warm-forest" />
                </button>
                {code ? <CodeBox code={code} onCopy={() => void copyCode(code)} /> : null}
              </div>
            ) : null}

            {sheet.kind === "invite" ? (
              <div className="mt-3 space-y-2">
                {sheet.child ? (
                  <>
                    <p className="text-[12px] leading-6 text-warm-muted">
                      رمز دعوة لربط جهاز {sheet.child.full_name} بحسابه، يكتبه مرة واحدة في منصة التلميذ.
                    </p>
                    {code ? null : (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void runCode(sheet.child as Child, "invite")}
                        className="h-11 w-full rounded-xl bg-warm-forest text-[13px] font-bold text-white disabled:opacity-60"
                      >
                        {busy === "invite" ? "جارٍ الإنشاء…" : "أنشئ رمز الدعوة"}
                      </button>
                    )}
                    {code ? <CodeBox code={code} onCopy={() => void copyCode(code)} /> : null}
                  </>
                ) : (
                  <>
                    <p className="text-[12px] leading-6 text-warm-muted">اختر الطفل الذي تريد ربط جهازه:</p>
                    {kids.length ? (
                      kids.map((kid) => (
                        <button
                          key={kid.id}
                          type="button"
                          onClick={() => setSheet({ kind: "invite", child: kid })}
                          className="flex min-h-12 w-full items-center justify-between rounded-xl border border-warm-line bg-warm-bg px-3 text-[13px] font-bold text-warm-ink"
                        >
                          {kid.full_name}
                          <Icon name="chevron-left" size={16} className="text-warm-muted" />
                        </button>
                      ))
                    ) : (
                      <p className="rounded-xl border border-dashed border-warm-line px-3 py-4 text-center text-[12px] text-warm-muted">
                        لا يوجد أبناء في حسابك بعد. أضف طفلًا أولًا.
                      </p>
                    )}
                  </>
                )}
              </div>
            ) : null}

            {sheet.kind === "access" ? (
              <div className="mt-3 space-y-2">
                <p className="text-[12px] leading-6 text-warm-muted">
                  رمز دخول التلميذ — يكتبه في منصة التلميذ وحده، بلا كلمة مرور.
                </p>
                {code ? (
                  <CodeBox code={code} onCopy={() => void copyCode(code)} />
                ) : (
                  <p className="text-[12px] leading-6 text-warm-muted">
                    {busy === "access" ? "جارٍ القراءة…" : "تعذّر عرض الرمز."}
                  </p>
                )}
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void rotateAccess(sheet.child)}
                  className="h-11 w-full rounded-xl border border-warm-line text-[13px] font-bold text-warm-ink disabled:opacity-60"
                >
                  {busy === "rotate" ? "جارٍ التجديد…" : "رمز جديد"}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </ChildActionsContext.Provider>
  );
}

function CodeBox({ code, onCopy }: { code: string; onCopy: () => void }) {
  return (
    <div className="rounded-2xl border border-warm-forest/20 bg-warm-mint-soft p-3 text-center">
      <p dir="ltr" className="select-all font-mono text-[24px] font-bold tracking-[0.35em] text-warm-forest">
        {code}
      </p>
      <button
        type="button"
        onClick={onCopy}
        className="mt-2 inline-flex h-10 items-center gap-2 rounded-lg border border-warm-forest/25 bg-warm-card px-3 text-[12px] font-bold text-warm-forest"
      >
        <Icon name="copy" size={15} />
        نسخ الرمز
      </button>
    </div>
  );
}
