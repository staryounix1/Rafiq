"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { usePlatformAccount } from "@/components/platform/account-gate";
import { classes } from "@/lib/data";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type TeacherClass = {
  id: string;
  name: string;
  stage: string | null;
  subject: string | null;
  room: string | null;
  students_count: number;
  next_session: string | null;
  notes: string | null;
  status: "active" | "archived";
};

type Draft = {
  id: string | null;
  name: string;
  stage: string;
  subject: string;
  room: string;
  students_count: string;
  next_session: string;
  notes: string;
  status: "active" | "archived";
};

const stages = ["ابتدائي", "إعدادي", "ثانوي"];
const emptyDraft: Draft = {
  id: null,
  name: "",
  stage: "ابتدائي",
  subject: "",
  room: "",
  students_count: "0",
  next_session: "",
  notes: "",
  status: "active",
};

const errorText: Record<string, string> = {
  teacher_not_found: "لم أجد حساب الأستاذ. سجّل الدخول من جديد.",
  class_not_found: "هذا القسم لم يعد موجوداً. حدّث الصفحة.",
  invalid_name: "اسم القسم قصير جداً (حرفان على الأقل).",
  invalid_students_count: "عدد التلاميذ يجب أن يكون بين 0 و500.",
  invalid_status: "حالة القسم غير صحيحة.",
};

function messageOf(error: { message?: string } | null): string {
  const raw = error?.message ?? "";
  for (const key of Object.keys(errorText)) {
    if (raw.includes(key)) return errorText[key];
  }
  return "تعذّر الحفظ. تحقق من الاتصال وحاول مرة أخرى.";
}

export default function TeacherClassesPage() {
  const { handle, loading: accountLoading } = usePlatformAccount("teacher");
  const [rows, setRows] = useState<TeacherClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const live = Boolean(handle) && supabaseConfigured;

  const load = useCallback(async () => {
    if (!live) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.rpc("teacher_classes_for", { p_handle: handle });
    setLoading(false);
    if (error) {
      setLoadError("تعذّر تحميل أقسامك من قاعدة البيانات.");
      return;
    }
    setLoadError("");
    setRows((data ?? []) as TeacherClass[]);
  }, [handle, live]);

  useEffect(() => {
    if (accountLoading) return;
    void load();
  }, [accountLoading, load]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const activeRows = rows.filter((row) => row.status === "active");
  const totalStudents = activeRows.reduce((sum, row) => sum + row.students_count, 0);

  const filtered = useMemo(() => {
    const q = query.trim();
    return rows.filter((row) => {
      const matchesStage = stageFilter === "all" || row.stage === stageFilter;
      const matchesQuery =
        !q ||
        row.name.includes(q) ||
        (row.subject ?? "").includes(q) ||
        (row.room ?? "").includes(q);
      return matchesStage && matchesQuery;
    });
  }, [rows, query, stageFilter]);

  function startAdd() {
    setNotice(null);
    setDraft({ ...emptyDraft, subject: "الرياضيات" });
  }

  function startEdit(row: TeacherClass) {
    setNotice(null);
    setDraft({
      id: row.id,
      name: row.name,
      stage: row.stage ?? "ابتدائي",
      subject: row.subject ?? "",
      room: row.room ?? "",
      students_count: String(row.students_count),
      next_session: row.next_session ?? "",
      notes: row.notes ?? "",
      status: row.status,
    });
  }

  async function save() {
    if (!draft || !live) return;
    const count = Number(draft.students_count);
    if (draft.name.trim().length < 2) {
      setNotice({ kind: "error", text: errorText.invalid_name });
      return;
    }
    if (!Number.isFinite(count) || count < 0 || count > 500) {
      setNotice({ kind: "error", text: errorText.invalid_students_count });
      return;
    }
    setSaving(true);
    const { error } = await supabase.rpc("save_teacher_class", {
      p_handle: handle,
      p_id: draft.id,
      p_name: draft.name,
      p_stage: draft.stage,
      p_subject: draft.subject,
      p_room: draft.room,
      p_students_count: count,
      p_next_session: draft.next_session,
      p_notes: draft.notes,
      p_status: draft.status,
    });
    setSaving(false);
    if (error) {
      setNotice({ kind: "error", text: messageOf(error) });
      return;
    }
    setDraft(null);
    setNotice({ kind: "ok", text: "تم حفظ القسم في قاعدة البيانات." });
    await load();
  }

  async function remove(row: TeacherClass) {
    if (!live) return;
    const ok = window.confirm(`حذف قسم «${row.name}»؟ لا يمكن التراجع عن الحذف.`);
    if (!ok) return;
    const { data, error } = await supabase.rpc("delete_teacher_class", {
      p_handle: handle,
      p_id: row.id,
    });
    if (error) {
      setNotice({ kind: "error", text: messageOf(error) });
      return;
    }
    setNotice({
      kind: "ok",
      text: data === "archived" ? "للقسم سجلّات، فأُرشف بدل حذفه." : "تم حذف القسم.",
    });
    await load();
  }

  async function toggleStatus(row: TeacherClass) {
    if (!live) return;
    const nextStatus = row.status === "active" ? "archived" : "active";
    const { error } = await supabase.rpc("save_teacher_class", {
      p_handle: handle,
      p_id: row.id,
      p_name: row.name,
      p_stage: row.stage ?? "",
      p_subject: row.subject ?? "",
      p_room: row.room ?? "",
      p_students_count: row.students_count,
      p_next_session: row.next_session ?? "",
      p_notes: row.notes ?? "",
      p_status: nextStatus,
    });
    if (error) {
      setNotice({ kind: "error", text: messageOf(error) });
      return;
    }
    setNotice({
      kind: "ok",
      text: nextStatus === "archived" ? "تم أرشفة القسم." : "تمت إعادة القسم إلى النشط.",
    });
    await load();
  }

  return (
    <Screen>
      <TopBar
        title="أقسامي"
        sub="إدارة الأقسام · الفصل الدراسي الأول"
        back="/teacher"
        action={
          <button
            type="button"
            onClick={live ? startAdd : undefined}
            disabled={!live}
            aria-label="إضافة قسم"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand disabled:opacity-40"
          >
            <Icon name="plus" size={19} />
          </button>
        }
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        {notice ? (
          <div
            role="status"
            className={`mb-3 rounded-lg px-3 py-2 text-[12px] font-bold ${
              notice.kind === "ok" ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink"
            }`}
          >
            {notice.text}
          </div>
        ) : null}

        {!live && !accountLoading ? (
          <div className="mb-3 rounded-lg bg-amber-soft px-3 py-2 text-[12px] font-bold text-amber-ink">
            سجّل الدخول بحساب الأستاذ لإضافة الأقسام وتعديلها. المعروض الآن نماذج تجريبية.
          </div>
        ) : null}

        {live && (loadError || (!loading && rows.length === 0)) ? (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-surface-low px-3 py-2 text-[12px] text-muted">
            <span>{loadError || "لا توجد أقسام بعد. أضف قسمك الأول."}</span>
            <button type="button" onClick={() => void load()} className="font-bold text-brand">
              تحديث
            </button>
          </div>
        ) : null}

        {draft ? (
          <section className="card mb-4 space-y-3" aria-label={draft.id ? "تعديل قسم" : "إضافة قسم"}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold">
                {draft.id ? "تعديل القسم" : "قسم جديد"}
              </h2>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="إغلاق"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-low text-muted"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            <label className="block">
              <span className="meta mb-1 block">اسم القسم</span>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="مثال: الثالث ابتدائي أ"
                className="field"
                aria-label="اسم القسم"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="meta mb-1 block">المستوى</span>
                <select
                  value={draft.stage}
                  onChange={(e) => setDraft({ ...draft, stage: e.target.value })}
                  className="field"
                  aria-label="المستوى"
                >
                  {stages.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="meta mb-1 block">عدد التلاميذ</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  inputMode="numeric"
                  value={draft.students_count}
                  onChange={(e) => setDraft({ ...draft, students_count: e.target.value })}
                  className="field"
                  aria-label="عدد التلاميذ"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="meta mb-1 block">المادة</span>
                <input
                  value={draft.subject}
                  onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                  placeholder="الرياضيات"
                  className="field"
                  aria-label="المادة"
                />
              </label>
              <label className="block">
                <span className="meta mb-1 block">القاعة</span>
                <input
                  value={draft.room}
                  onChange={(e) => setDraft({ ...draft, room: e.target.value })}
                  placeholder="قاعة 12"
                  className="field"
                  aria-label="القاعة"
                />
              </label>
            </div>

            <label className="block">
              <span className="meta mb-1 block">الحصة القادمة</span>
              <input
                value={draft.next_session}
                onChange={(e) => setDraft({ ...draft, next_session: e.target.value })}
                placeholder="اليوم 10:30"
                className="field"
                aria-label="الحصة القادمة"
              />
            </label>

            <label className="block">
              <span className="meta mb-1 block">ملاحظات</span>
              <textarea
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                rows={2}
                className="field"
                aria-label="ملاحظات"
              />
            </label>

            <label className="block">
              <span className="meta mb-1 block">الحالة</span>
              <select
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as Draft["status"] })}
                className="field"
                aria-label="الحالة"
              >
                <option value="active">نشط</option>
                <option value="archived">مؤرشف</option>
              </select>
            </label>

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary btn-sm flex-1">
                <Icon name="save" size={14} />
                {saving ? "جارٍ الحفظ…" : "حفظ"}
              </button>
              <button type="button" onClick={() => setDraft(null)} className="btn-secondary btn-sm flex-1">
                إلغاء
              </button>
            </div>
          </section>
        ) : null}

        <div className="relative">
          <Icon name="search" size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن قسم أو مادة أو قاعة…"
            aria-label="بحث"
            className="field pr-10"
          />
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setStageFilter("all")}
            className={`chip shrink-0 ${stageFilter === "all" ? "bg-brand text-white" : "border border-surface-high bg-white text-muted"}`}
          >
            كل الأقسام · {live ? rows.length : classes.length}
          </button>
          {stages.map((stage) => {
            const count = rows.filter((row) => row.stage === stage).length;
            if (!count) return null;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(stage)}
                className={`chip shrink-0 ${stageFilter === stage ? "bg-brand text-white" : "border border-surface-high bg-white text-muted"}`}
              >
                {stage} · {count}
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-3">
          {loading && live ? (
            <p className="rounded-xl bg-surface-low px-3 py-4 text-center text-[12px] text-muted">جارٍ تحميل الأقسام…</p>
          ) : null}

          {!live
            ? classes.map((c) => (
                <div key={c.id} className="card">
                  <div className="flex items-start gap-3">
                    <span className={`icon-bubble h-11 w-11 ${toneStyles[c.tone].soft} ${toneStyles[c.tone].text}`}>
                      <Icon name="school" size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[15px] font-semibold">{c.name}</p>
                      <p className="meta mt-0.5">{c.students} تلميذاً · {c.room}</p>
                    </div>
                    <Badge tone={c.attendance >= 90 ? "success" : "amber"}>حضور {c.attendance}%</Badge>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Link href={`/teacher/classes/${c.id}`} className="btn-secondary btn-sm flex-1">
                      <Icon name="users" size={14} />
                      التلاميذ
                    </Link>
                    <Link href="/teacher/evaluate" className="btn-primary btn-sm flex-1">
                      <Icon name="clipboard" size={14} />
                      تقييم
                    </Link>
                  </div>
                </div>
              ))
            : null}

          {live && !loading
            ? filtered.map((row) => (
                <div key={row.id} className="card">
                  <div className="flex items-start gap-3">
                    <span
                      className={`icon-bubble h-11 w-11 ${
                        row.status === "active" ? "bg-brand-soft text-brand" : "bg-surface-low text-outline"
                      }`}
                    >
                      <Icon name="school" size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[15px] font-semibold">{row.name}</p>
                      <p className="meta mt-0.5">
                        {[row.stage, row.room, `${row.students_count} تلميذاً`].filter(Boolean).join(" · ")}
                      </p>
                      {row.subject ? <p className="meta mt-0.5">{row.subject}</p> : null}
                      {row.next_session ? (
                        <p className="meta mt-0.5 flex items-center gap-1">
                          <Icon name="clock" size={12} />
                          {row.next_session}
                        </p>
                      ) : null}
                      {row.notes ? <p className="mt-1 text-[11px] text-muted">{row.notes}</p> : null}
                    </div>
                    <Badge tone={row.status === "active" ? "success" : "coral"}>
                      {row.status === "active" ? "نشط" : "مؤرشف"}
                    </Badge>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => startEdit(row)} className="btn-primary btn-sm flex-1">
                      <Icon name="pencil" size={14} />
                      تعديل
                    </button>
                    <button type="button" onClick={() => void toggleStatus(row)} className="btn-secondary btn-sm flex-1">
                      <Icon name="history" size={14} />
                      {row.status === "active" ? "أرشفة" : "استعادة"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(row)}
                      aria-label={`حذف ${row.name}`}
                      className="btn-secondary btn-sm px-3 text-danger-ink"
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              ))
            : null}

          {live && !loading && rows.length > 0 && filtered.length === 0 ? (
            <p className="rounded-xl bg-surface-low px-3 py-4 text-center text-[12px] text-muted">
              لا قسم يطابق البحث.
            </p>
          ) : null}
        </div>

        <SectionHead title="إحصاء سريع" />
        <div className="rounded-xl bg-brand p-4 text-white">
          <p className="text-[11px] text-white/80">مجموع تلاميذي</p>
          <p className="mt-1 font-display text-[26px] font-semibold leading-none">
            {live ? totalStudents : 74} تلميذاً
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[10.5px]">
            <div className="rounded-md bg-white/10 px-2.5 py-2">
              <p className="font-bold">{live ? activeRows.length : 3}</p>
              <p className="text-white/78">أقسام نشطة</p>
            </div>
            <div className="rounded-md bg-white/10 px-2.5 py-2">
              <p className="font-bold">{live ? rows.filter((row) => row.status === "archived").length : 0}</p>
              <p className="text-white/78">مؤرشفة</p>
            </div>
          </div>
        </div>
      </main>
    </Screen>
  );
}
