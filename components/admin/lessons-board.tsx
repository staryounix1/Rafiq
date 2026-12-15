"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import type { LessonRecord } from "@/lib/content/types";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#080C11]/70 px-3 py-2.5 text-[13px] text-exec-text placeholder:text-exec-dim focus:border-emerald-400/60 focus:outline-none";

const statusStyle: Record<string, { label: string; className: string }> = {
  published: { label: "منشور", className: "border-emerald-400/35 bg-emerald-400/12 text-emerald-300" },
  draft: { label: "مسودة", className: "border-white/15 bg-white/[0.06] text-exec-muted" },
  ai_draft: { label: "مسودة آلية", className: "border-cyan-300/30 bg-cyan-300/10 text-cyan-200" },
  in_review: { label: "قيد المراجعة", className: "border-amber-300/30 bg-amber-300/10 text-amber-200" },
  approved: { label: "معتمد", className: "border-emerald-300/30 bg-emerald-300/10 text-emerald-200" },
  hidden: { label: "مخفي", className: "border-white/10 bg-white/[0.03] text-exec-dim" },
  archived: { label: "مؤرشف", className: "border-white/10 bg-white/[0.03] text-exec-dim" },
};

export type UnitGroup = { key: string; label: string; units: { id: string; label: string; path: string }[] };

export type LessonsBoardProps = {
  lessons: LessonRecord[];
  filtered: LessonRecord[];
  unitPath: (unitId: string) => string;
  unitGroups: UnitGroup[];
  counts: { all: number; published: number; draft: number; hidden: number };
  query: string;
  onQuery: (value: string) => void;
  status: string;
  onStatus: (value: string) => void;
  unitFilter: string;
  onUnitFilter: (value: string) => void;
  loading: boolean;
  error: string | null;
  flash: string | null;
  busy: boolean;
  onRefresh: () => void;
  onCreate: () => void;
  onDuplicate: (lesson: LessonRecord) => void;
  onPublish: (lesson: LessonRecord) => void;
  onUnpublish: (lesson: LessonRecord) => void;
  onAskDelete: (lesson: LessonRecord) => void;
  creating: {
    open: boolean;
    title: string;
    level: string;
    subject: string;
    unit: string;
    levels: { id: string; label: string }[];
    subjects: { id: string; name: string }[];
    units: { id: string; title: string }[];
    onTitle: (value: string) => void;
    onLevel: (value: string) => void;
    onSubject: (value: string) => void;
    onUnit: (value: string) => void;
    onClose: () => void;
    onSubmit: () => void;
  };
  deleting: { lesson: LessonRecord | null; onClose: () => void; onConfirm: () => void };
};

function StatusChip({ status }: { status: string }) {
  const tone = statusStyle[status] ?? { label: status, className: "border-white/15 bg-white/[0.06] text-exec-muted" };
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[12px] font-bold ${tone.className}`}
    >
      {tone.label}
    </span>
  );
}

export function LessonsBoard({
  lessons,
  filtered,
  unitPath,
  unitGroups,
  counts,
  query,
  onQuery,
  status,
  onStatus,
  unitFilter,
  onUnitFilter,
  loading,
  error,
  flash,
  busy,
  onRefresh,
  onCreate,
  onDuplicate,
  onPublish,
  onUnpublish,
  onAskDelete,
  creating,
  deleting,
}: LessonsBoardProps) {
  useEffect(() => {
    if (!creating.open && !deleting.lesson) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (deleting.lesson) deleting.onClose();
      else creating.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [creating.open, creating.onClose, deleting.lesson, deleting.onClose]);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-10 pt-4 lg:px-6 lg:pt-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-emerald-300">
            <Icon name="book-open" size={17} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-[21px] font-bold leading-7 text-exec-text">الدروس</h1>
            <p className="mt-0.5 text-[12.5px] leading-5 text-exec-muted">
              إنشاء، تعديل، نسخ، نشر، وإصدارات قابلة للاسترجاع.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/lessons/new"
            className="exec-pill inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-[12.5px] font-bold text-exec-text transition"
          >
            <Icon name="sparkles" size={15} className="text-emerald-300" />
            المحرر الحي
          </Link>
          <button
            type="button"
            onClick={onCreate}
            className="exec-primary inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-extrabold"
          >
            <Icon name="plus" size={16} />
            درس جديد
          </button>
        </div>
      </header>

      {flash ? (
        <div
          className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-[12px] font-semibold text-emerald-200"
          role="status"
        >
          <Icon name="check-circle" size={15} className="mt-0.5 shrink-0" />
          <span>{flash}</span>
        </div>
      ) : null}
      {error ? (
        <div
          className="mt-3 flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-[12px] font-semibold text-red-200"
          role="alert"
        >
          <Icon name="warning" size={15} className="mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </div>
      ) : null}

      <div className="exec-card mt-4 p-3 sm:p-3.5">
        <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="تصفية بالحالة">
          {[
            { key: "", label: "الكل", count: counts.all },
            { key: "published", label: "منشور", count: counts.published },
            { key: "draft", label: "مسودة", count: counts.draft },
            { key: "hidden", label: "مخفي", count: counts.hidden },
          ].map((t) => {
            const active = status === t.key;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={active}
                onClick={() => onStatus(t.key)}
                className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold transition ${
                  active ? "exec-primary" : "exec-pill text-exec-muted hover:text-exec-text"
                }`}
              >
                {t.label}
                <span className={`tabular-nums ${active ? "opacity-80" : "text-exec-dim"}`}>{t.count}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-exec-dim"
            />
            <input
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="ابحث بعنوان الدرس أو ملخصه…"
              aria-label="بحث في الدروس"
              className={`${fieldClass} pr-9`}
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={unitFilter}
              onChange={(e) => onUnitFilter(e.target.value)}
              aria-label="تصفية حسب الوحدة"
              className={`${fieldClass} sm:w-[300px]`}
            >
              <option value="">كل الوحدات</option>
              {unitGroups.map((group) => (
                <optgroup key={group.key || "none"} label={group.label}>
                  {group.units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              onClick={onRefresh}
              aria-label="تحديث القائمة"
              className="exec-pill grid h-10 w-10 shrink-0 place-items-center rounded-xl text-exec-muted transition hover:text-emerald-300"
            >
              <Icon name="refresh" size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-live="polite">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="exec-card flex items-start gap-3 px-4 py-3.5">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3.5 w-2/5 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-2.5 w-3/5 animate-pulse rounded bg-white/[0.05]" />
                  <div className="h-2.5 w-1/3 animate-pulse rounded bg-white/[0.05]" />
                </div>
                <div className="h-8 w-8 animate-pulse rounded-lg bg-white/[0.06]" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="exec-card px-6 py-12 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-exec-dim">
              <Icon name="book-open" size={22} />
            </span>
            <p className="mt-3 font-display text-[15px] font-bold text-exec-text">لا توجد دروس</p>
            <p className="mx-auto mt-1 max-w-sm text-[12px] leading-6 text-exec-muted">
              {lessons.length === 0
                ? "أنشئ درسًا جديدًا داخل وحدة، ثم اكتب شرحه وانشره."
                : "لا درس يطابق البحث أو التصفية الحالية. جرّب كلمة أخرى أو أعد التصفية."}
            </p>
            <button
              type="button"
              onClick={onCreate}
              className="exec-primary mx-auto mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-extrabold"
            >
              <Icon name="plus" size={16} />
              درس جديد
            </button>
          </div>
        ) : (
          filtered.map((lesson) => (
            <article key={lesson.id} className="exec-card px-3.5 py-3 sm:px-4 sm:py-3.5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="grid min-h-[26px] grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <Link
                      href={`/admin/lessons/edit?id=${lesson.id}`}
                      className="min-w-0 break-words text-[13.5px] font-bold leading-6 text-exec-text transition hover:text-emerald-300"
                    >
                      {lesson.title}
                    </Link>
                    <StatusChip status={lesson.status} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12.5px] leading-5 text-exec-muted">
                    {lesson.summary || "بلا ملخص"}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-4 text-exec-dim">
                    <span className="flex min-w-0 max-w-full items-center gap-1">
                      <Icon name="layers" size={12} className="shrink-0" />
                      <span className="min-w-0 truncate">{unitPath(lesson.unit_id)}</span>
                    </span>
                    <span className="font-mono tabular-nums">v{lesson.published_version}</span>
                    <span className="font-mono tabular-nums" dir="ltr">
                      {new Date(lesson.updated_at).toLocaleDateString("en-GB")}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    href={`/admin/lessons/edit?id=${lesson.id}`}
                    aria-label="تعديل الدرس"
                    className="grid h-9 w-9 place-items-center rounded-lg text-exec-muted transition hover:bg-emerald-400/10 hover:text-emerald-300"
                  >
                    <Icon name="pencil" size={15} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => onDuplicate(lesson)}
                    disabled={busy}
                    aria-label="نسخ الدرس"
                    className="grid h-9 w-9 place-items-center rounded-lg text-exec-muted transition hover:bg-white/[0.06] hover:text-exec-text disabled:opacity-40"
                  >
                    <Icon name="copy" size={15} />
                  </button>
                  {lesson.status === "approved" ? (
                    <button
                      type="button"
                      onClick={() => onPublish(lesson)}
                      disabled={busy}
                      aria-label="نشر الدرس"
                      className="grid h-9 w-9 place-items-center rounded-lg text-exec-muted transition hover:bg-emerald-400/10 hover:text-emerald-300 disabled:opacity-40"
                    >
                      <Icon name="check-circle" size={15} />
                    </button>
                  ) : null}
                  {lesson.status === "published" ? (
                    <button
                      type="button"
                      onClick={() => onUnpublish(lesson)}
                      aria-label="إخفاء الدرس"
                      className="grid h-9 w-9 place-items-center rounded-lg text-exec-muted transition hover:bg-amber-300/10 hover:text-amber-200"
                    >
                      <Icon name="eye-off" size={15} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onAskDelete(lesson)}
                    aria-label="حذف الدرس"
                    className="grid h-9 w-9 place-items-center rounded-lg text-exec-muted transition hover:bg-red-400/10 hover:text-red-300"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {creating.open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
          role="presentation"
        >
          <button
            type="button"
            aria-label="إغلاق"
            className="absolute inset-0 cursor-default"
            onClick={creating.onClose}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-lesson-title"
            className="exec-card relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl p-4 sm:rounded-2xl sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="create-lesson-title" className="font-display text-[16px] font-bold text-exec-text">
                درس جديد
              </h2>
              <button
                type="button"
                onClick={creating.onClose}
                aria-label="إغلاق"
                className="grid h-8 w-8 place-items-center rounded-lg text-exec-muted transition hover:bg-white/[0.06] hover:text-exec-text"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-exec-muted">عنوان الدرس</span>
                <input
                  value={creating.title}
                  onChange={(e) => creating.onTitle(e.target.value)}
                  autoFocus
                  placeholder="مثال: سورة الفاتحة"
                  className={fieldClass}
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-[12px] font-bold text-exec-muted">المستوى</span>
                  <select value={creating.level} onChange={(e) => creating.onLevel(e.target.value)} className={fieldClass}>
                    {creating.levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[12px] font-bold text-exec-muted">المادة</span>
                  <select
                    value={creating.subject}
                    onChange={(e) => creating.onSubject(e.target.value)}
                    disabled={!creating.level}
                    className={fieldClass}
                  >
                    {creating.subjects.length === 0 ? <option value="">—</option> : null}
                    {creating.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[12px] font-bold text-exec-muted">الوحدة</span>
                  <select
                    value={creating.unit}
                    onChange={(e) => creating.onUnit(e.target.value)}
                    disabled={!creating.subject}
                    className={fieldClass}
                  >
                    {creating.units.length === 0 ? <option value="">—</option> : null}
                    {creating.units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[12px] leading-5 text-exec-muted">
                يُنشأ الدرس كمسودة فارغة، ثم يُفتح في المحرر لإضافة المحتوى والأهداف والتمارين.
              </p>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={creating.onClose}
                className="exec-pill inline-flex min-h-10 items-center rounded-xl px-4 text-[12.5px] font-bold text-exec-muted transition hover:text-exec-text"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={creating.onSubmit}
                disabled={busy || !creating.title.trim() || !creating.unit}
                className="exec-primary inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-extrabold disabled:opacity-40"
              >
                <Icon name="plus" size={15} />
                إنشاء وفتح المحرر
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deleting.lesson ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="presentation"
        >
          <button
            type="button"
            aria-label="إغلاق"
            className="absolute inset-0 cursor-default"
            onClick={deleting.onClose}
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-lesson-title"
            className="exec-card relative w-full max-w-sm p-4"
          >
            <div className="flex items-start gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-400/10 text-red-300">
                <Icon name="trash" size={16} />
              </span>
              <div className="min-w-0">
                <h2 id="delete-lesson-title" className="text-[14px] font-bold text-exec-text">
                  حذف الدرس؟
                </h2>
                <p className="mt-1 break-words text-[12px] leading-6 text-exec-muted">
                  «{deleting.lesson.title}» سيُحذف نهائيًا مع تمارينه. لا يمكن التراجع.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={deleting.onClose}
                className="exec-pill inline-flex min-h-10 items-center rounded-xl px-4 text-[12.5px] font-bold text-exec-muted transition hover:text-exec-text"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={deleting.onConfirm}
                disabled={busy}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-500/20 px-4 text-[12.5px] font-extrabold text-red-200 transition hover:bg-red-500/30 disabled:opacity-40"
              >
                <Icon name="trash" size={14} />
                حذف
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
