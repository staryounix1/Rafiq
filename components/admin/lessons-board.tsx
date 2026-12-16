"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import type { LessonRecord, LevelRecord, SubjectRecord, UnitRecord } from "@/lib/content/types";

type UnitRow = UnitRecord & { entry?: string | null };

const STATUS_LABEL: Record<string, string> = {
  published: "منشور",
  approved: "معتمد",
  in_review: "قيد المراجعة",
  draft: "مسودة",
  ai_draft: "مسودة ذكية",
  hidden: "مخفي",
  archived: "مؤرشف",
};

const STATUS_TONE: Record<string, string> = {
  published: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  approved: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  in_review: "border-violet-400/30 bg-violet-400/10 text-violet-300",
  draft: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  ai_draft: "border-exec-gold/30 bg-exec-gold/10 text-exec-gold",
  hidden: "border-white/15 bg-white/5 text-exec-muted",
  archived: "border-white/15 bg-white/5 text-exec-muted",
};

const TABS: { id: string; label: string }[] = [
  { id: "", label: "الكل" },
  { id: "published", label: "المنشورة" },
  { id: "approved", label: "المعتمدة" },
  { id: "in_review", label: "قيد المراجعة" },
  { id: "draft", label: "المسودات" },
  { id: "ai_draft", label: "المسودات الذكية" },
  { id: "hidden", label: "المخفية" },
];

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ar-MA", { year: "numeric", month: "short", day: "numeric" });
}

function statusLabel(status: string) {
  return STATUS_LABEL[status] ?? status;
}

type TreeLevel = {
  id: string;
  name: string;
  sort: number;
  subjects: {
    id: string;
    name: string;
    units: { id: string; title: string; entry?: string | null; lessons: LessonRecord[] }[];
  }[];
  lessonCount: number;
  subjectCount: number;
  unitCount: number;
};

export type BoardCounts = {
  all: number;
  published: number;
  approved?: number;
  in_review?: number;
  draft: number;
  ai_draft?: number;
  hidden: number;
};

export function LessonsBoard({
  levels,
  subjects,
  units,
  lessons,
  filtered,
  unitPath,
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
  onDuplicate,
  onPublish,
  onUnpublish,
  onAskDelete,
  onAskAgent,
  deleting,
  onCreate,
  creating,
  unitGroups,
}: {
  levels?: LevelRecord[];
  subjects?: SubjectRecord[];
  units?: UnitRow[];
  lessons: LessonRecord[];
  filtered: LessonRecord[];
  unitPath: (unitId: string) => string;
  counts: BoardCounts;
  query: string;
  onQuery: (v: string) => void;
  status: string;
  onStatus: (v: string) => void;
  unitFilter: string;
  onUnitFilter: (v: string) => void;
  loading: boolean;
  error: string | null;
  flash: string | null;
  busy: boolean;
  onRefresh: () => void;
  onDuplicate: (lesson: LessonRecord) => void;
  onPublish: (lesson: LessonRecord) => void;
  onUnpublish: (lesson: LessonRecord) => void;
  onAskDelete: (lesson: LessonRecord) => void;
  onAskAgent?: (prompt?: string) => void;
  deleting: { lesson: LessonRecord | null; onClose: () => void; onConfirm: () => void };
  /** Legacy props kept so older previews keep compiling. */
  onCreate?: () => void;
  creating?: unknown;
  unitGroups?: unknown;
}) {
  const levelRows = levels ?? [];
  const subjectRows = subjects ?? [];
  const unitRows = units ?? [];
  const askAgent = onAskAgent ?? (() => undefined);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = useMemo(() => lessons.find((l) => l.id === selectedId) ?? null, [lessons, selectedId]);

  useEffect(() => {
    if (selectedId && !lessons.some((l) => l.id === selectedId)) setSelectedId(null);
  }, [lessons, selectedId]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  useEffect(() => {
    if (!deleting.lesson) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") deleting.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleting]);

  function toggle(key: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const tree = useMemo<TreeLevel[]>(() => {
    if (levelRows.length === 0) {
      const byUnit = new Map<string, LessonRecord[]>();
      for (const lesson of filtered) {
        const list = byUnit.get(lesson.unit_id) ?? [];
        list.push(lesson);
        byUnit.set(lesson.unit_id, list);
      }
      if (!byUnit.size) return [];
      const pseudoUnits = [...byUnit.entries()].map(([uid, list]) => ({
        id: uid,
        title: unitPath(uid),
        entry: null,
        lessons: list.sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "ar")),
      }));
      return [
        {
          id: "__all",
          name: "كل الدروس",
          sort: 0,
          subjects: [{ id: "__subjects", name: "الدروس", units: pseudoUnits }],
          lessonCount: filtered.length,
          subjectCount: 1,
          unitCount: pseudoUnits.length,
        },
      ];
    }
    const levelById = new Map(levelRows.map((l) => [l.id, l]));
    const subjectById = new Map(subjectRows.map((s) => [s.id, s]));
    const unitById = new Map(unitRows.map((u) => [u.id, u]));
    const byUnit = new Map<string, LessonRecord[]>();
    for (const lesson of filtered) {
      const list = byUnit.get(lesson.unit_id) ?? [];
      list.push(lesson);
      byUnit.set(lesson.unit_id, list);
    }
    for (const list of byUnit.values()) {
      list.sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "ar"));
    }

    const subjectIdsByLevel = new Map<string, Set<string>>();
    for (const subject of subjectRows) {
      const set = subjectIdsByLevel.get(subject.level_id) ?? new Set<string>();
      set.add(subject.id);
      subjectIdsByLevel.set(subject.level_id, set);
    }
    const unitIdsBySubject = new Map<string, Set<string>>();
    for (const unit of unitRows) {
      const set = unitIdsBySubject.get(unit.subject_id) ?? new Set<string>();
      set.add(unit.id);
      unitIdsBySubject.set(unit.subject_id, set);
    }

    // Only show branches that contain at least one lesson matching the filters.
    const activeUnitIds = new Set(byUnit.keys());
    const activeSubjectIds = new Set<string>();
    for (const uid of activeUnitIds) {
      const unit = unitById.get(uid);
      if (unit) activeSubjectIds.add(unit.subject_id);
    }
    const activeLevelIds = new Set<string>();
    for (const sid of activeSubjectIds) {
      const subject = subjectById.get(sid);
      if (subject) activeLevelIds.add(subject.level_id);
    }

    return levelRows
      .filter((level) => activeLevelIds.has(level.id))
      .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "ar"))
      .map<TreeLevel>((level) => {
        const levelSubjects = subjectRows
          .filter((s) => s.level_id === level.id && activeSubjectIds.has(s.id))
          .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "ar"))
          .map((subject) => ({
            ...subject,
            units: unitRows
              .filter((u) => u.subject_id === subject.id && activeUnitIds.has(u.id))
              .sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "ar"))
              .map((unit) => ({
                ...unit,
                lessons: byUnit.get(unit.id) ?? [],
              })),
          }));
        const lessonCount = levelSubjects.reduce(
          (sum, s) => sum + s.units.reduce((uSum, u) => uSum + u.lessons.length, 0),
          0,
        );
        return { ...level, subjects: levelSubjects, lessonCount, subjectCount: levelSubjects.length, unitCount: levelSubjects.reduce((n, s) => n + s.units.length, 0) };
      });
  }, [levelRows, subjectRows, unitRows, filtered, unitPath]);

  const total = tree.reduce((n, l) => n + l.lessonCount, 0);

  return (
    <div className="min-h-dvh bg-[#0B0F14] text-exec-text" dir="rtl">
      <div className="mx-auto max-w-7xl px-4 py-5 lg:px-6">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-[11px] font-bold tracking-wide text-exec-gold">لوحة التحكم · المحتوى التعليمي</p>
            <h1 className="mt-1 font-display text-[24px] font-bold leading-tight text-exec-text">الدروس</h1>
            <p className="mt-1 text-[13px] leading-6 text-exec-muted">
              شجرة المنهج: المستوى ← المادة ← الوحدة ← الدرس. أنشئ الدروس الجديدة عبر الوكيل الذكي وأدِر الحالات من هنا.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => askAgent()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-exec-gold px-3.5 py-2.5 text-[12px] font-bold text-[#0B0F14] transition-opacity hover:opacity-90"
            >
              <Icon name="sparkles" className="h-4 w-4" />
              اطلب من الوكيل
            </button>
            {onCreate && (
              <button
                type="button"
                onClick={onCreate}
                disabled={Boolean(creating)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-[12px] font-bold text-exec-text transition-colors hover:bg-white/10 disabled:opacity-40"
              >
                درس جديد
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading || busy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-[12px] font-bold text-exec-text transition-colors hover:bg-white/10 disabled:opacity-40"
            >
              <Icon name="refresh" className="h-4 w-4" />
              تحديث
            </button>
          </div>
        </header>

        {error && (
          <div role="alert" className="mt-3 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3 py-2 text-[12px] text-rose-200">
            {error}
          </div>
        )}
        {flash && (
          <div role="status" className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-[12px] text-emerald-200">
            {flash}
          </div>
        )}

        <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="إجمالي الدروس" value={counts.all} tone="gold" />
          <StatCard label="منشورة" value={counts.published} tone="emerald" />
          <StatCard label="مسودات" value={counts.draft + (counts.ai_draft ?? 0)} tone="amber" />
          <StatCard label="مخفية" value={counts.hidden} tone="muted" />
        </section>

        <section className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="حالة الدرس">
            {TABS.map((tab) => {
              const count =
                tab.id === ""
                  ? counts.all
                  : tab.id === "draft"
                    ? counts.draft + (counts.ai_draft ?? 0)
                    : (counts[tab.id as keyof BoardCounts] ?? 0);
              const active = status === tab.id;
              return (
                <button
                  key={tab.id || "all"}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onStatus(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                    active
                      ? "border-exec-gold/50 bg-exec-gold/15 text-exec-gold"
                      : "border-white/10 bg-white/5 text-exec-muted hover:text-exec-text"
                  }`}
                >
                  {tab.label}
                  <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px] tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_260px]">
            <label className="relative block">
              <span className="sr-only">بحث في الدروس</span>
              <input
                value={query}
                onChange={(e) => onQuery(e.target.value)}
                placeholder="ابحث بالعنوان أو الملخص…"
                className="w-full rounded-xl border border-white/10 bg-[#0F151D] px-3 py-2.5 pe-9 text-[13px] text-exec-text placeholder:text-exec-muted focus:outline-none focus:ring-2 focus:ring-exec-gold/40"
              />
              <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-exec-muted">
                <Icon name="search" className="h-4 w-4" />
              </span>
            </label>
            <label>
              <span className="sr-only">تصفية حسب الوحدة</span>
              <select
                value={unitFilter}
                onChange={(e) => onUnitFilter(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0F151D] px-3 py-2.5 text-[13px] text-exec-text focus:outline-none focus:ring-2 focus:ring-exec-gold/40"
              >
                <option value="">كل الوحدات</option>
                {unitRows
                  .slice()
                  .sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "ar"))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {subjectNameOf(u.subject_id, subjectRows, levelRows)} · {u.title}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </section>

        <div className="mt-4 space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center text-[13px] text-exec-muted">جارٍ تحميل الدروس…</div>
          ) : tree.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-exec-gold/25 bg-exec-gold/10 text-exec-gold">
                <Icon name="book-open" className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[14px] font-bold text-exec-text">{lessons.length === 0 ? "لا توجد دروس بعد" : "لا توجد دروس مطابقة للفلاتر"}</p>
                <p className="mt-1 text-[12px] text-exec-muted">
                  {lessons.length === 0 ? "اطلب من الوكيل الذكي إنشاء وحدات ودروس كاملة في المنهج." : "جرّب مسح البحث أو تغيير الحالة."}
                </p>
              </div>
              {lessons.length === 0 && (
                <button
                  type="button"
                  onClick={() => askAgent()}
                  className="rounded-xl bg-exec-gold px-4 py-2 text-[12px] font-bold text-[#0B0F14]"
                >
                  اطلب من الوكيل
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="px-1 text-[11px] text-exec-muted">عرض {total} درساً في {tree.length} مستوى</p>
              {tree.map((level) => {
                const levelKey = `level:${level.id}`;
                const levelOpen = !collapsed.has(levelKey);
                return (
                  <section key={level.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                    <button
                      type="button"
                      onClick={() => toggle(levelKey)}
                      aria-expanded={levelOpen}
                      className="flex w-full flex-wrap items-center gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-3 text-start"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-exec-gold/25 bg-exec-gold/10 text-exec-gold">
                        <Icon name="layers" className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-bold text-exec-text">{level.sort ? `المستوى ${level.sort} — ` : ""}{level.name}</span>
                        <span className="mt-0.5 block text-[11px] text-exec-muted">{level.subjectCount} مادة · {level.unitCount} وحدة · {level.lessonCount} درس</span>
                      </span>
                      <span className="text-[11px] text-exec-muted" aria-hidden>{levelOpen ? "▲" : "▼"}</span>
                    </button>

                    {levelOpen && (
                      <div className="space-y-3 p-3">
                        {level.subjects.map((subject) => {
                          const subjectKey = `subject:${subject.id}`;
                          const subjectOpen = !collapsed.has(subjectKey);
                          const lessonTotal = subject.units.reduce((n, u) => n + u.lessons.length, 0);
                          return (
                            <div key={subject.id} className="rounded-xl border border-white/10 bg-[#0F151D]/70">
                              <button
                                type="button"
                                onClick={() => toggle(subjectKey)}
                                aria-expanded={subjectOpen}
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-start"
                              >
                                <span className="h-2 w-2 shrink-0 rounded-full bg-exec-gold" aria-hidden />
                                <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-exec-text">{subject.name}</span>
                                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-exec-muted">{lessonTotal} درس · {subject.units.length} وحدة</span>
                                <span className="text-[10px] text-exec-muted" aria-hidden>{subjectOpen ? "▲" : "▼"}</span>
                              </button>

                              {subjectOpen && (
                                <div className="space-y-2 border-t border-white/10 p-2.5">
                                  {subject.units.map((unit) => {
                                    const unitKey = `unit:${unit.id}`;
                                    const unitOpen = !collapsed.has(unitKey);
                                    return (
                                      <div key={unit.id} className="rounded-lg border border-white/10 bg-white/[0.025]">
                                        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                                          <button
                                            type="button"
                                            onClick={() => toggle(unitKey)}
                                            aria-expanded={unitOpen}
                                            className="flex min-w-0 flex-1 items-center gap-2 text-start"
                                          >
                                            <Icon name="folder" className="h-4 w-4 shrink-0 text-exec-gold" />
                                            <span className="min-w-0">
                                              <span className="block truncate text-[12px] font-bold text-exec-text">{unit.title}</span>
                                              {unit.entry && <span className="block text-[10px] text-exec-muted">{unit.entry}</span>}
                                            </span>
                                            <span className="ms-1 rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-bold text-exec-muted">{unit.lessons.length}</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => askAgent(`أضف درساً كاملاً في وحدة «${unit.title}»${subject ? ` في مادة ${subject.name}` : ""}${level ? ` (${level.name})` : ""}`)}
                                            className="rounded-lg border border-exec-gold/30 bg-exec-gold/10 px-2 py-1 text-[10px] font-bold text-exec-gold transition-colors hover:bg-exec-gold/20"
                                          >
                                            + درس بالوكيل
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => askAgent(`رتّب دروس وحدة «${unit.title}»${subject ? ` في مادة ${subject.name}` : ""}`)}
                                            className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold text-exec-muted transition-colors hover:text-exec-text"
                                          >
                                            ترتيب بالوكيل
                                          </button>
                                        </div>

                                        {unitOpen && (
                                          <div className="space-y-1.5 border-t border-white/10 p-2">
                                            {unit.lessons.length === 0 ? (
                                              <p className="px-2 py-1 text-[11px] text-exec-muted">لا دروس مطابقة داخل هذه الوحدة.</p>
                                            ) : (
                                              unit.lessons.map((lesson) => (
                                                <div
                                                  key={lesson.id}
                                                  className={`rounded-lg border p-2.5 transition-colors ${selectedId === lesson.id ? "border-exec-gold/50 bg-exec-gold/[0.07]" : "border-white/10 bg-white/[0.03] hover:border-white/20"}`}
                                                >
                                                  <div className="flex flex-wrap items-start gap-2">
                                                    <button
                                                      type="button"
                                                      onClick={() => setSelectedId(lesson.id)}
                                                      className="min-w-0 flex-1 text-start"
                                                    >
                                                      <span className="flex flex-wrap items-center gap-1.5">
                                                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_TONE[lesson.status] ?? "border-white/10 bg-white/5 text-exec-muted"}`}>
                                                          {statusLabel(lesson.status)}
                                                        </span>
                                                        <span className="break-words text-[13px] font-bold text-exec-text">{lesson.title}</span>
                                                      </span>
                                                      {lesson.summary && (
                                                        <span className="mt-1 line-clamp-2 block text-[11px] leading-5 text-exec-muted">{lesson.summary}</span>
                                                      )}
                                                      <span className="mt-1 block text-[10px] text-exec-muted">
                                                        {lesson.duration ?? 0} دقيقة · آخر تحديث {formatDate(lesson.updated_at)}
                                                      </span>
                                                    </button>
                                                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                                                      <Link
                                                        href={`/admin/lessons/edit?id=${lesson.id}`}
                                                        className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold text-exec-text hover:bg-white/10"
                                                      >
                                                        تعديل
                                                      </Link>
                                                      <button
                                                        type="button"
                                                        onClick={() => onDuplicate(lesson)}
                                                        disabled={busy}
                                                        className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold text-exec-muted hover:text-exec-text disabled:opacity-40"
                                                      >
                                                        نسخ
                                                      </button>
                                                      {lesson.status === "approved" && (
                                                        <button
                                                          type="button"
                                                          onClick={() => onPublish(lesson)}
                                                          disabled={busy}
                                                          className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-[10px] font-bold text-emerald-300 disabled:opacity-40"
                                                        >
                                                          نشر
                                                        </button>
                                                      )}
                                                      {lesson.status === "published" && (
                                                        <button
                                                          type="button"
                                                          onClick={() => onUnpublish(lesson)}
                                                          disabled={busy}
                                                          className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold text-exec-muted hover:text-exec-text disabled:opacity-40"
                                                        >
                                                          إخفاء
                                                        </button>
                                                      )}
                                                      <button
                                                        type="button"
                                                        onClick={() => onAskDelete(lesson)}
                                                        disabled={busy}
                                                        className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-2 py-1 text-[10px] font-bold text-rose-300 disabled:opacity-40"
                                                      >
                                                        حذف
                                                      </button>
                                                    </div>
                                                  </div>
                                                </div>
                                              ))
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </>
          )}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-start bg-black/60" role="dialog" aria-modal="true" aria-label={`تفاصيل الدرس ${selected.title}`}>
          <button type="button" aria-label="إغلاق التفاصيل" onClick={() => setSelectedId(null)} className="absolute inset-0 cursor-default" />
          <aside className="relative z-10 h-full w-full max-w-md overflow-y-auto border-e border-white/10 bg-[#0B0F14] p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_TONE[selected.status] ?? "border-white/10 bg-white/5 text-exec-muted"}`}>
                  {statusLabel(selected.status)}
                </span>
                <h2 className="mt-2 break-words text-[18px] font-bold leading-snug text-exec-text">{selected.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="إغلاق"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-exec-muted hover:text-exec-text"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-3 space-y-2 text-[12px]">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                <dt className="text-[10px] text-exec-muted">المسار</dt>
                <dd className="mt-0.5 break-words text-exec-text">{unitPath(selected.unit_id)}</dd>
              </div>
              {selected.summary && (
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                  <dt className="text-[10px] text-exec-muted">الملخص</dt>
                  <dd className="mt-0.5 leading-6 text-exec-text">{selected.summary}</dd>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                  <dt className="text-[10px] text-exec-muted">المدة</dt>
                  <dd className="mt-0.5 text-exec-text">{selected.duration ?? 0} دقيقة</dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                  <dt className="text-[10px] text-exec-muted">آخر تحديث</dt>
                  <dd className="mt-0.5 text-exec-text">{formatDate(selected.updated_at)}</dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                  <dt className="text-[10px] text-exec-muted">المحتوى</dt>
                  <dd className="mt-0.5 text-exec-text">{selected.content?.length ?? 0} كتلة</dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                  <dt className="text-[10px] text-exec-muted">الأهداف</dt>
                  <dd className="mt-0.5 text-exec-text">{selected.objectives?.length ?? 0} هدف</dd>
                </div>
              </div>
              {selected.objectives && selected.objectives.length > 0 && (
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                  <dt className="text-[10px] text-exec-muted">الأهداف التعلّمية</dt>
                  <dd className="mt-1">
                    <ul className="list-disc space-y-1 pe-4 text-exec-text">
                      {selected.objectives.map((obj, i) => (
                        <li key={i} className="break-words leading-6">{obj}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/admin/lessons/edit?id=${selected.id}`}
                className="rounded-xl bg-exec-gold px-3.5 py-2 text-[12px] font-bold text-[#0B0F14]"
              >
                فتح المحرر
              </Link>
              <button
                type="button"
                onClick={() => askAgent(`حسّن درس «${selected.title}» وأكمل محتواه وأسئلته`)}
                className="rounded-xl border border-exec-gold/30 bg-exec-gold/10 px-3.5 py-2 text-[12px] font-bold text-exec-gold"
              >
                اطلب من الوكيل تحسينه
              </button>
              {selected.status === "approved" && (
                <button type="button" onClick={() => onPublish(selected)} disabled={busy} className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2 text-[12px] font-bold text-emerald-300 disabled:opacity-40">
                  نشر
                </button>
              )}
              {selected.status === "published" && (
                <button type="button" onClick={() => onUnpublish(selected)} disabled={busy} className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-[12px] font-bold text-exec-text disabled:opacity-40">
                  إخفاء
                </button>
              )}
              <button type="button" onClick={() => onDuplicate(selected)} disabled={busy} className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-[12px] font-bold text-exec-text disabled:opacity-40">
                نسخ
              </button>
              <button type="button" onClick={() => onAskDelete(selected)} disabled={busy} className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2 text-[12px] font-bold text-rose-300 disabled:opacity-40">
                حذف
              </button>
            </div>
          </aside>
        </div>
      )}

      {deleting.lesson && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="تأكيد الحذف">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#111821] p-5 shadow-2xl">
            <h2 className="text-[16px] font-bold text-exec-text">حذف الدرس؟</h2>
            <p className="mt-2 break-words text-[12px] leading-6 text-exec-muted">
              سيُحذف «{deleting.lesson.title}» نهائياً مع أسئلته. لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={deleting.onClose}
                disabled={busy}
                className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-[12px] font-bold text-exec-text disabled:opacity-40"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={deleting.onConfirm}
                disabled={busy}
                className="rounded-xl bg-rose-500 px-3.5 py-2 text-[12px] font-bold text-white disabled:opacity-40"
              >
                {busy ? "جارٍ الحذف…" : "حذف نهائي"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone: "gold" | "emerald" | "amber" | "muted" }) {
  const toneClass = {
    gold: "border-exec-gold/25 bg-exec-gold/10 text-exec-gold",
    emerald: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
    amber: "border-amber-400/25 bg-amber-400/10 text-amber-300",
    muted: "border-white/10 bg-white/5 text-exec-muted",
  }[tone];
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-exec-muted">{label}</span>
        <span className={`h-2 w-2 rounded-full ${toneClass.split(" ").slice(0, 2).join(" ")}`} aria-hidden />
      </div>
      <p className={`mt-2 font-display text-[26px] font-bold tabular-nums leading-none ${tone === "gold" ? "text-exec-gold" : "text-exec-text"}`}>{value}</p>
    </div>
  );
}

function subjectNameOf(subjectId: string, subjects: SubjectRecord[], levels: LevelRecord[]) {
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) return "بلا مادة";
  const level = levels.find((l) => l.id === subject.level_id);
  return level ? `${subject.name} (${level.name})` : subject.name;
}
