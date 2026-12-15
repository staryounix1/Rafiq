"use client";

import { useEffect } from "react";
import { Icon } from "@/components/icon";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#080C11]/70 px-3 py-2.5 text-[13px] text-exec-text placeholder:text-exec-dim focus:border-emerald-400/60 focus:outline-none";

export type UnitRow = {
  id: string;
  title: string;
  summary: string | null;
  subject_id: string | null;
  sort: number | null;
  active: boolean | null;
};

export type UnitsBoardProps = {
  units: UnitRow[];
  filtered: UnitRow[];
  subjectName: (subjectId: string | null) => string;
  lessonCounts: Record<string, { total: number; published: number }>;
  subjects: { id: string; name: string }[];
  counts: { all: number; active: number; subjects: number; lessons: number };
  query: string;
  onQuery: (value: string) => void;
  subjectFilter: string;
  onSubjectFilter: (value: string) => void;
  loading: boolean;
  error: string | null;
  flash: string | null;
  busy: boolean;
  onRefresh: () => void;
  onCreate: () => void;
  onEdit: (unit: UnitRow) => void;
  onAskDelete: (unit: UnitRow) => void;
  dialog: {
    open: boolean;
    editing: boolean;
    subject: string;
    title: string;
    summary: string;
    sort: string;
    active: boolean;
    onSubject: (value: string) => void;
    onTitle: (value: string) => void;
    onSummary: (value: string) => void;
    onSort: (value: string) => void;
    onActive: (value: boolean) => void;
    onClose: () => void;
    onSubmit: () => void;
  };
  deleting: { unit: UnitRow | null; onClose: () => void; onConfirm: () => void };
};

const subjectTint = [
  "from-emerald-400/20 to-emerald-400/5 text-emerald-300",
  "from-cyan-400/20 to-cyan-400/5 text-cyan-300",
  "from-amber-400/20 to-amber-400/5 text-amber-300",
  "from-violet-400/20 to-violet-400/5 text-violet-300",
  "from-sky-400/20 to-sky-400/5 text-sky-300",
  "from-rose-400/20 to-rose-400/5 text-rose-300",
];

function ActiveChip({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[12px] font-bold ${
        active
          ? "border-emerald-400/35 bg-emerald-400/12 text-emerald-300"
          : "border-white/10 bg-white/[0.03] text-exec-dim"
      }`}
    >
      {active ? "مفعّلة" : "معطّلة"}
    </span>
  );
}

export function UnitsBoard({
  units,
  filtered,
  subjectName,
  lessonCounts,
  subjects,
  counts,
  query,
  onQuery,
  subjectFilter,
  onSubjectFilter,
  loading,
  error,
  flash,
  busy,
  onRefresh,
  onCreate,
  onEdit,
  onAskDelete,
  dialog,
  deleting,
}: UnitsBoardProps) {
  useEffect(() => {
    if (!dialog.open && !deleting.unit) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (deleting.unit) deleting.onClose();
      else dialog.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog.open, dialog.onClose, deleting.unit, deleting.onClose]);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-10 pt-4 lg:px-6 lg:pt-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-emerald-300">
            <Icon name="layers" size={17} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-[21px] font-bold leading-7 text-exec-text">الوحدات الدراسية</h1>
            <p className="mt-0.5 text-[12.5px] leading-5 text-exec-muted">
              تنظيم الدروس داخل كل مادة، بالترتيب التعليمي.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="exec-primary inline-flex min-h-10 items-center gap-1.5 self-start rounded-xl px-4 text-[12.5px] font-extrabold"
        >
          <Icon name="plus" size={16} />
          وحدة جديدة
        </button>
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

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "إجمالي الوحدات", value: counts.all, icon: "layers", tint: "text-emerald-300" },
          { label: "مفعّلة", value: counts.active, icon: "check-circle", tint: "text-cyan-300" },
          { label: "المواد", value: counts.subjects, icon: "book-open", tint: "text-amber-300" },
          { label: "الدروس", value: counts.lessons, icon: "sparkles", tint: "text-violet-300" },
        ].map((card) => (
          <div key={card.label} className="exec-card flex items-center gap-2.5 px-3 py-2.5">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.05] ${card.tint}`}>
              <Icon name={card.icon} size={15} />
            </span>
            <div className="min-w-0">
              <p className="font-display text-[16px] font-bold leading-5 tabular-nums text-exec-text">{card.value}</p>
              <p className="truncate text-[11.5px] leading-4 text-exec-muted">{card.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="exec-card mt-3 p-3 sm:p-3.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-exec-dim"
            />
            <input
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="ابحث بعنوان الوحدة أو محورها…"
              aria-label="بحث في الوحدات"
              className={`${fieldClass} pr-9`}
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={subjectFilter}
              onChange={(e) => onSubjectFilter(e.target.value)}
              aria-label="تصفية حسب المادة"
              className={`${fieldClass} sm:w-[260px]`}
            >
              <option value="">كل المواد</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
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
                <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-white/[0.06]" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3.5 w-2/5 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-2.5 w-3/5 animate-pulse rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="exec-card px-6 py-12 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-exec-dim">
              <Icon name="layers" size={22} />
            </span>
            <p className="mt-3 font-display text-[15px] font-bold text-exec-text">لا توجد وحدات</p>
            <p className="mx-auto mt-1 max-w-sm text-[12px] leading-6 text-exec-muted">
              {units.length === 0
                ? "أضف وحدة إلى مادة، ثم ابدأ بإنشاء دروسها."
                : "لا وحدة تطابق البحث أو التصفية الحالية. جرّب كلمة أخرى أو أعد التصفية."}
            </p>
            <button
              type="button"
              onClick={onCreate}
              className="exec-primary mx-auto mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-extrabold"
            >
              <Icon name="plus" size={16} />
              وحدة جديدة
            </button>
          </div>
        ) : (
          filtered.map((unit, index) => {
            const count = lessonCounts[unit.id] ?? { total: 0, published: 0 };
            const pct = count.total ? Math.round((count.published / count.total) * 100) : 0;
            const tint = subjectTint[index % subjectTint.length];
            return (
              <article key={unit.id} className="exec-card px-3.5 py-3 sm:px-4 sm:py-3.5">
                <div className="flex items-start gap-3">
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-gradient-to-b ${tint}`}
                  >
                    <Icon name="layers" size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="grid min-h-[26px] grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                      <p className="min-w-0 break-words text-[13.5px] font-bold leading-6 text-exec-text">
                        {unit.title}
                      </p>
                      <ActiveChip active={unit.active !== false} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-5 text-exec-muted">
                      {unit.summary || "بلا محور"}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-4 text-exec-dim">
                      <span className="flex min-w-0 max-w-full items-center gap-1">
                        <Icon name="book-open" size={12} className="shrink-0" />
                        <span className="min-w-0 truncate">{subjectName(unit.subject_id)}</span>
                      </span>
                      <span className="tabular-nums">{count.total} دروس</span>
                      <span className="tabular-nums">ترتيب {unit.sort ?? 0}</span>
                    </div>
                    <div
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`المنشور من دروس ${unit.title}`}
                    >
                      <div
                        className={`h-full rounded-full ${count.total && pct === 100 ? "bg-emerald-400" : "bg-cyan-400/70"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(unit)}
                      aria-label="تعديل الوحدة"
                      className="grid h-9 w-9 place-items-center rounded-lg text-exec-muted transition hover:bg-emerald-400/10 hover:text-emerald-300"
                    >
                      <Icon name="pencil" size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAskDelete(unit)}
                      aria-label="حذف الوحدة"
                      className="grid h-9 w-9 place-items-center rounded-lg text-exec-muted transition hover:bg-red-400/10 hover:text-red-300"
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {dialog.open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="presentation">
          <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={dialog.onClose} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unit-dialog-title"
            className="exec-card relative max-h-[90dvh] w-full max-w-md overflow-y-auto p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                  <Icon name="layers" size={16} />
                </span>
                <h2 id="unit-dialog-title" className="text-[14px] font-bold text-exec-text">
                  {dialog.editing ? "تعديل الوحدة" : "إنشاء وحدة جديدة"}
                </h2>
              </div>
              <button
                type="button"
                onClick={dialog.onClose}
                aria-label="إغلاق النافذة"
                className="grid h-8 w-8 place-items-center rounded-lg text-exec-muted transition hover:bg-white/[0.06] hover:text-exec-text"
              >
                <Icon name="x" size={15} />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-exec-muted">المادة</span>
                <select value={dialog.subject} onChange={(e) => dialog.onSubject(e.target.value)} className={fieldClass}>
                  <option value="">—</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-exec-muted">عنوان الوحدة</span>
                <input
                  value={dialog.title}
                  onChange={(e) => dialog.onTitle(e.target.value)}
                  placeholder="الوحدة 3 · الكسور"
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-exec-muted">محور الوحدة</span>
                <input
                  value={dialog.summary}
                  onChange={(e) => dialog.onSummary(e.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-exec-muted">الترتيب</span>
                <input
                  value={dialog.sort}
                  onChange={(e) => dialog.onSort(e.target.value)}
                  inputMode="numeric"
                  className={fieldClass}
                />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <span className="text-[12.5px] font-bold text-exec-text">مفعّلة في التطبيق</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dialog.active}
                  onClick={() => dialog.onActive(!dialog.active)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    dialog.active ? "bg-emerald-400" : "bg-white/15"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                      dialog.active ? "right-0.5" : "right-[22px]"
                    }`}
                  />
                </button>
              </label>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={dialog.onClose}
                className="exec-pill inline-flex min-h-10 items-center rounded-xl px-4 text-[12.5px] font-bold text-exec-muted transition hover:text-exec-text"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={dialog.onSubmit}
                disabled={busy || !dialog.title.trim() || !dialog.subject}
                className="exec-primary inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-extrabold disabled:opacity-40"
              >
                <Icon name="check-circle" size={15} />
                {dialog.editing ? "حفظ التعديلات" : "إنشاء الوحدة"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deleting.unit ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="presentation">
          <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={deleting.onClose} />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-unit-title"
            className="exec-card relative w-full max-w-sm p-4"
          >
            <div className="flex items-start gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-400/10 text-red-300">
                <Icon name="trash" size={16} />
              </span>
              <div className="min-w-0">
                <h2 id="delete-unit-title" className="text-[14px] font-bold text-exec-text">
                  حذف الوحدة؟
                </h2>
                <p className="mt-1 break-words text-[12px] leading-6 text-exec-muted">
                  «{deleting.unit.title}» سيُحذف نهائيًا. لا يمكن التراجع.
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
