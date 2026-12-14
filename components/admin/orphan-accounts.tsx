"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { Btn, Notice, Panel, inputClass } from "@/components/admin/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Orphan = {
  auth_user_id: string;
  email: string;
  full_name: string | null;
  declared_role: string | null;
  state: "missing_account" | "email_conflict";
  created_at: string;
  last_sign_in_at: string | null;
};

type Level = { id: string; name: string; stage: string | null };

const ROLES = [
  { key: "parent", label: "ولي أمر", icon: "user" },
  { key: "student", label: "تلميذ", icon: "cap" },
  { key: "teacher", label: "أستاذ", icon: "school" },
] as const;

const ROLE_LABEL: Record<string, string> = { parent: "ولي أمر", student: "تلميذ", teacher: "أستاذ" };

const REFUSALS: Record<string, string> = {
  not_authorized: "هذه الأداة للمشرف الأعلى فقط.",
  email_conflict:
    "هذا البريد مسجَّل في صف قائم بلا حساب دخول. لن نستولي عليه تلقائيًا: اربط الصف القديم يدويًا ثم أعد المحاولة.",
  invalid_level: "اختر المستوى الدراسي أولًا.",
  invalid_role: "الدور المطلوب غير معروف.",
  already_linked: "الحساب مرتبط بالفعل، حدّث القائمة.",
  user_not_found: "المستخدم غير مؤكد أو محذوف، لا يمكن ربطه.",
  parent_not_found: "ولي الأمر المختار غير موجود.",
};

function when(iso: string | null) {
  if (!iso) return "لم يدخل بعد";
  return new Intl.DateTimeFormat("ar", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
}

export function OrphanAccounts({ onLinked }: { onLinked?: () => void }) {
  const [rows, setRows] = useState<Orphan[] | null>(null);
  const [levels, setLevels] = useState<Level[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [openLevel, setOpenLevel] = useState<string | null>(null);
  const [levelPick, setLevelPick] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setError("لم تُضبط بيانات الاتصال بـSupabase.");
      return;
    }
    setError(null);
    const { data, error: callError } = await supabase.rpc("admin_orphan_accounts");
    if (callError) {
      const missing =
        callError.code === "PGRST202" ||
        callError.code === "42883" ||
        /could not find the function|does not exist/i.test(callError.message ?? "");
      if (missing) {
        setNeedsMigration(true);
        setRows([]);
        return;
      }
      setError(callError.message);
      return;
    }
    setNeedsMigration(false);
    setRows((data ?? []) as Orphan[]);
  }, []);

  useEffect(() => {
    void load();
    (async () => {
      const { data } = await supabase.rpc("child_level_options");
      setLevels((data ?? []) as Level[]);
    })();
  }, [load]);

  async function link(row: Orphan, role: "parent" | "student" | "teacher") {
    const level = levelPick[row.auth_user_id];
    if (role === "student" && !level) {
      setOpenLevel(row.auth_user_id);
      setBanner({ tone: "error", text: "اختر المستوى الدراسي للتلميذ قبل الربط." });
      return;
    }

    setBusy(`${row.auth_user_id}:${role}`);
    setBanner(null);
    const { data, error: callError } = await supabase.rpc("admin_link_orphan_account", {
      p_auth_user_id: row.auth_user_id,
      p_role: role,
      p_full_name: row.full_name,
      p_level_id: role === "student" ? level : null,
      p_parent_id: null,
    });

    if (callError) {
      setBusy(null);
      setBanner({ tone: "error", text: callError.message });
      return;
    }

    const result = (data ?? {}) as { ok?: boolean; error?: string; name?: string };
    if (!result.ok) {
      setBusy(null);
      setBanner({
        tone: "error",
        text: REFUSALS[result.error ?? ""] ?? `تعذّر الربط (${result.error ?? "خطأ غير معروف"}).`,
      });
      return;
    }

    setBanner({ tone: "success", text: `تم ربط ${result.name ?? row.email} كـ${ROLE_LABEL[role]} وتفعيل الحساب.` });
    setOpenLevel(null);
    await load();
    setBusy(null);
    onLinked?.();
  }

  const count = rows?.length ?? 0;

  return (
    <Panel
      title="حسابات تحتاج ربطًا بالمنصة"
      desc="دخلوا من صفحة الدخول ولم يجدوا صف منصة. اربط الحساب من هنا فيعمل فورًا دون تدخّل في قاعدة البيانات."
      action={
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            count > 0 ? "bg-warning-soft text-warning-ink" : "bg-success-soft text-success-ink"
          }`}
        >
          <Icon name={count > 0 ? "warning" : "check"} className="h-3.5 w-3.5" />
          {rows === null ? "…" : count > 0 ? `${count} معلّق` : "لا شيء معلّق"}
        </span>
      }
    >
      <div className="space-y-3 p-4">
        {banner ? <Notice tone={banner.tone === "error" ? "error" : "success"}>{banner.text}</Notice> : null}

        {needsMigration ? (
          <Notice tone="info">
            أداة الحل تحتاج تحديث قاعدة البيانات{" "}
            <span className="font-mono text-[11px]">0023_orphan_accounts</span>. طبّق الترحيل ثم أعد فتح الصفحة.
          </Notice>
        ) : null}

        {error ? <Notice tone="error">{error}</Notice> : null}

        {rows === null && !error && !needsMigration ? (
          <div className="space-y-2" aria-hidden>
            {[0, 1].map((i) => (
              <div key={i} className="h-[68px] animate-pulse rounded-lg bg-surface-low" />
            ))}
          </div>
        ) : null}

        {rows !== null && rows.length === 0 && !needsMigration ? (
          <div className="flex items-center gap-3 rounded-lg border border-surface-high bg-surface-low px-3 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success-soft text-success-ink">
              <Icon name="check" className="h-4 w-4" />
            </span>
            <p className="text-[12.5px] leading-6 text-muted">كل حساب دخل التطبيق له صف منصة. لا شيء يحتاج ربطًا الآن.</p>
          </div>
        ) : null}

        {rows !== null && rows.length > 0 ? (
          <ul className="divide-y divide-surface-high overflow-hidden rounded-lg border border-surface-high">
            {rows.map((row) => {
              const conflict = row.state === "email_conflict";
              const picking = openLevel === row.auth_user_id;
              return (
                <li key={row.auth_user_id} className="px-3 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[13px] font-bold text-ink">{row.full_name ?? row.email}</span>
                        {row.declared_role && ROLE_LABEL[row.declared_role] ? (
                          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-bold text-brand">
                            طلب: {ROLE_LABEL[row.declared_role]}
                          </span>
                        ) : null}
                        {conflict ? (
                          <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10.5px] font-bold text-warning-ink">
                            بريد متعارض
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-[11.5px] text-outline" dir="ltr">
                        {row.email}
                      </p>
                      <p className="mt-1 text-[11px] text-outline">آخر دخول: {when(row.last_sign_in_at)}</p>
                      {conflict ? (
                        <p className="mt-1 text-[11px] leading-5 text-warning-ink">
                          يوجد صف قديم بالبريد نفسه بلا حساب دخول؛ ربط ولي الأمر أو الأستاذ مرفوض حتى يُعالج ذلك الصف.
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {ROLES.map((role) => {
                        const disabled = busy !== null || (conflict && role.key !== "student");
                        const working = busy === `${row.auth_user_id}:${role.key}`;
                        return (
                          <Btn
                            key={role.key}
                            variant={role.key === "student" ? "secondary" : "ghost"}
                            icon={role.icon}
                            disabled={disabled}
                            onClick={() =>
                              role.key === "student"
                                ? setOpenLevel(picking ? null : row.auth_user_id)
                                : void link(row, role.key)
                            }
                          >
                            {working ? "جارٍ الربط…" : `ربط كـ ${role.label}`}
                          </Btn>
                        );
                      })}
                    </div>
                  </div>

                  {picking ? (
                    <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-surface-low p-2.5">
                      <label className="min-w-[180px] flex-1">
                        <span className="mb-1 block text-[11px] font-bold text-muted">المستوى الدراسي للتلميذ</span>
                        <select
                          className={inputClass}
                          value={levelPick[row.auth_user_id] ?? ""}
                          onChange={(event) =>
                            setLevelPick((prev) => ({ ...prev, [row.auth_user_id]: event.target.value }))
                          }
                        >
                          <option value="">— اختر المستوى —</option>
                          {levels.map((level) => (
                            <option key={level.id} value={level.id}>
                              {level.stage ? `${level.stage} · ${level.name}` : level.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Btn icon="check" disabled={busy !== null} onClick={() => void link(row, "student")}>
                        {busy === `${row.auth_user_id}:student` ? "جارٍ الربط…" : "تأكيد ربط التلميذ"}
                      </Btn>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </Panel>
  );
}
