"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { supabase } from "@/lib/supabase";
import { Btn, Confirm, EmptyState, Field, Modal, Notice, PageHead, Panel, Spinner, StatusPill, UnitSelect, inputClass } from "@/components/admin/ui";
import type { LessonRecord, LevelRecord, UnitRecord, SubjectRecord, Question } from "@/lib/content/types";

type UnitRow = UnitRecord & { entry?: string | null };

export default function LessonsPage() {
  const router = useRouter();
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [units, setUnits] = useState<UnitRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [levels, setLevels] = useState<LevelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [unitFilter, setUnitFilter] = useState("");

  const [creating, setCreating] = useState(false);
  const [newLevel, setNewLevel] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newUnit, setNewUnit] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<LessonRecord | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [l, u, s, lv] = await Promise.all([
      supabase.from("lessons").select("*").order("updated_at", { ascending: false }),
      supabase.from("units").select("*").order("sort"),
      supabase.from("subjects").select("*").order("sort"),
      supabase.from("levels").select("*").order("sort"),
    ]);
    const err = l.error || u.error || s.error || lv.error;
    if (err) setError(err.message);
    else {
      setLessons((l.data ?? []) as LessonRecord[]);
      setUnits((u.data ?? []) as UnitRecord[]);
      setSubjects((s.data ?? []) as SubjectRecord[]);
      setLevels((lv.data ?? []) as LevelRecord[]);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(t);
  }, [flash]);

  const unitPath = useCallback(
    (unitId: string) => {
      const unit = units.find((u) => u.id === unitId) as UnitRow | undefined;
      if (!unit) return "—";
      const subject = subjects.find((s) => s.id === unit.subject_id);
      const level = subject ? levels.find((l) => l.id === subject.level_id) : undefined;
      const entry = unit.entry ? ` (${unit.entry})` : "";
      return `${level ? `المستوى ${level.sort}` : "بلا مستوى"}${subject ? ` · ${subject.name}` : ""} · ${unit.title}${entry}`;
    },
    [units, subjects, levels],
  );

  const unitGroups = useMemo(() => {
    const levelById = new Map(levels.map((l) => [l.id, l]));
    const subjectById = new Map(subjects.map((s) => [s.id, s]));
    const groups = new Map<
      string,
      {
        key: string;
        label: string;
        levelSort: number;
        units: { id: string; label: string; path: string; subjectSort: number; unitSort: number }[];
      }
    >();
    for (const unit of units as UnitRow[]) {
      const subject = subjectById.get(unit.subject_id);
      const level = subject ? levelById.get(subject.level_id) : undefined;
      const short = level ? `المستوى ${level.sort}` : "بلا مستوى";
      const entry = unit.entry ? ` (${unit.entry})` : "";
      const key = level?.id ?? "";
      const group = groups.get(key) ?? {
        key,
        label: level ? `${short} — ${level.name}` : "بلا مستوى",
        levelSort: level?.sort ?? Number.MAX_SAFE_INTEGER,
        units: [],
      };
      group.units.push({
        id: unit.id,
        label: `${subject ? `${subject.name} · ` : ""}${unit.title}${entry}`,
        path: `${short}${subject ? ` · ${subject.name}` : ""} · ${unit.title}${entry}`,
        subjectSort: subject?.sort ?? Number.MAX_SAFE_INTEGER,
        unitSort: unit.sort,
      });
      groups.set(key, group);
    }
    return [...groups.values()]
      .sort((a, b) => a.levelSort - b.levelSort || a.label.localeCompare(b.label, "ar"))
      .map((group) => ({
        key: group.key,
        label: group.label,
        units: group.units
          .sort((a, b) => a.subjectSort - b.subjectSort || a.unitSort - b.unitSort || a.label.localeCompare(b.label, "ar"))
          .map(({ id, label, path }) => ({ id, label, path })),
      }));
  }, [units, subjects, levels]);

  const pickerLevels = useMemo(
    () => levels.filter((l) => l.active).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "ar")),
    [levels],
  );

  const pickerSubjects = useMemo(
    () =>
      subjects
        .filter((s) => s.active && s.level_id === newLevel)
        .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "ar")),
    [subjects, newLevel],
  );

  const pickerUnits = useMemo(
    () =>
      (units as UnitRow[])
        .filter((u) => u.subject_id === newSubject)
        .sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "ar")),
    [units, newSubject],
  );

  function firstUnitOf(subjectId: string) {
    return (units as UnitRow[]).filter((u) => u.subject_id === subjectId).sort((a, b) => a.sort - b.sort)[0];
  }

  function openCreate() {
    setError(null);
    setNewTitle("");
    const level = pickerLevels.find((l) => l.stage === "ابتدائي") ?? pickerLevels[0];
    const levelSubjects = level
      ? subjects.filter((s) => s.active && s.level_id === level.id).sort((a, b) => a.sort - b.sort)
      : [];
    const subject = levelSubjects.find((s) => s.name === "التربية الإسلامية") ?? levelSubjects[0];
    const subjectUnits = subject
      ? (units as UnitRow[]).filter((u) => u.subject_id === subject.id).sort((a, b) => a.sort - b.sort)
      : [];
    const unit = subjectUnits.find((u) => u.title === "الوحدة 1" && u.entry === "التزكية") ?? subjectUnits[0];
    setNewLevel(level?.id ?? "");
    setNewSubject(subject?.id ?? "");
    setNewUnit(unit?.id ?? "");
    setCreating(true);
  }

  function pickLevel(levelId: string) {
    const levelSubjects = subjects
      .filter((s) => s.active && s.level_id === levelId)
      .sort((a, b) => a.sort - b.sort);
    const subject = levelSubjects.find((s) => s.name === "التربية الإسلامية") ?? levelSubjects[0];
    setNewLevel(levelId);
    setNewSubject(subject?.id ?? "");
    setNewUnit(subject ? firstUnitOf(subject.id)?.id ?? "" : "");
  }

  function pickSubject(subjectId: string) {
    setNewSubject(subjectId);
    setNewUnit(firstUnitOf(subjectId)?.id ?? "");
  }

  const filtered = useMemo(() => {
    return lessons.filter((l) => {
      if (status && l.status !== status) return false;
      if (unitFilter && l.unit_id !== unitFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return l.title.toLowerCase().includes(q) || (l.summary ?? "").toLowerCase().includes(q);
      }
      return true;
    });
  }, [lessons, status, unitFilter, query]);

  async function createLesson() {
    if (!newUnit || !newTitle.trim()) return;
    setBusy(true);
    const { data, error: insertError } = await supabase
      .from("lessons")
      .insert({ unit_id: newUnit, title: newTitle.trim(), status: "draft", content: [], objectives: [], skills: [] })
      .select("id")
      .single();
    setBusy(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    router.push(`/admin/lessons/edit?id=${data.id}`);
  }

  async function duplicate(lesson: LessonRecord) {
    setBusy(true);
    const { data, error: insertError } = await supabase
      .from("lessons")
      .insert({
        unit_id: lesson.unit_id,
        title: `${lesson.title} (نسخة)`,
        summary: lesson.summary,
        duration: lesson.duration,
        status: "draft",
        content: lesson.content,
        objectives: lesson.objectives,
        skills: lesson.skills,
        sort: lesson.sort + 1,
      })
      .select("id")
      .single();
    if (!insertError && data) {
      const { data: questions } = await supabase.rpc("lesson_question_bank", { p_lesson_id: lesson.id });
      const bank = (questions ?? []) as Question[];
      if (bank.length) {
        await supabase.from("questions").insert(
          bank.map((q) => ({
            lesson_id: data.id,
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            answer: q.answer,
            explanation: q.explanation,
            hint: q.hint,
            points: q.points,
            difficulty: q.difficulty,
            sort: q.sort,
          })),
        );
      }
      setFlash("تم إنشاء نسخة جديدة كمسودة.");
      await load();
    } else if (insertError) {
      setError(insertError.message);
    }
    setBusy(false);
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    const { error: deleteError } = await supabase.from("lessons").delete().eq("id", deleting.id);
    setBusy(false);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setDeleting(null);
    setFlash("تم حذف الدرس.");
    await load();
  }

  // A lesson reaches `published` only from `approved`: rafiq.publish_lesson()
  // refuses anything else, so the quick action is offered for that state alone.
  async function publish(lesson: LessonRecord) {
    if (lesson.status !== "approved") return;
    const { error: rpcError } = await supabase.rpc("publish_lesson", { p_lesson_id: lesson.id, p_note: "نشر سريع من القائمة" });
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setFlash("تم النشر وإصدار نسخة جديدة.");
    await load();
  }

  async function unpublish(lesson: LessonRecord) {
    if (lesson.status !== "published") return;
    const { error: updateError } = await supabase.from("lessons").update({ status: "hidden" }).eq("id", lesson.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setFlash("تم إخفاء الدرس عن المتعلمين.");
    await load();
  }

  const counts = useMemo(
    () => ({
      all: lessons.length,
      published: lessons.filter((l) => l.status === "published").length,
      draft: lessons.filter((l) => l.status === "draft").length,
      hidden: lessons.filter((l) => l.status === "hidden").length,
    }),
    [lessons],
  );

  return (
    <div className="space-y-4">
      <PageHead
        title="الدروس"
        sub="المحرر الكامل: إنشاء، تعديل، نسخ، نشر، وإصدارات قابلة للاسترجاع."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/lessons/new"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-brand/40 bg-brand-tint px-3 text-[12.5px] font-bold text-brand transition hover:bg-brand/10"
            >
              <Icon name="sparkles" size={15} />
              المحرر الحي
            </Link>
            <Btn icon="plus" onClick={openCreate}>
              درس جديد
            </Btn>
          </div>
        }
      />

      {flash ? <Notice tone="success">{flash}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="flex flex-wrap gap-2">
        {[
          { key: "", label: "الكل", count: counts.all },
          { key: "published", label: "منشور", count: counts.published },
          { key: "draft", label: "مسودة", count: counts.draft },
          { key: "hidden", label: "مخفي", count: counts.hidden },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatus(t.key)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-bold transition ${
              status === t.key ? "border-brand bg-brand text-white" : "border-surface-high bg-white text-muted hover:border-brand-tint"
            }`}
          >
            {t.label}
            <span className="tabular-nums opacity-70">{t.count}</span>
          </button>
        ))}
      </div>

      <Panel>
        <div className="flex flex-wrap items-center gap-2 border-b border-surface-high px-3 py-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Icon name="search" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بعنوان الدرس أو ملخصه…"
              className="w-full rounded-md border border-surface-high py-2 pr-9 pl-3 text-[13px] focus:border-brand focus:outline-none"
            />
          </div>
          <UnitSelect
            groups={unitGroups}
            value={unitFilter}
            onChange={setUnitFilter}
            ariaLabel="تصفية حسب الوحدة"
            placeholder="كل الوحدات"
            showPath={false}
            className="w-full max-w-[300px]"
          />
          <button type="button" onClick={() => void load()} className="rounded-md p-2 text-outline hover:bg-surface-low hover:text-brand" aria-label="تحديث">
            <Icon name="refresh" className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <Spinner />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="book-open"
            title="لا توجد دروس"
            desc="أنشئ درسًا جديدًا داخل وحدة، ثم اكتب شرحه وانشره."
            action={<Btn icon="plus" onClick={openCreate}>درس جديد</Btn>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right">
              <thead>
                <tr className="border-b border-surface-high bg-surface-low/60">
                  {["الدرس", "الوحدة", "الحالة", "الإصدار", "آخر تعديل", "إجراءات"].map((h) => (
                    <th key={h} className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-wide text-outline">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((lesson) => (
                  <tr key={lesson.id} className="border-b border-surface-high/70 last:border-0 hover:bg-surface-low/40">
                    <td className="px-3 py-3">
                      <Link href={`/admin/lessons/edit?id=${lesson.id}`} className="block">
                        <span className="block text-[13px] font-bold text-ink">{lesson.title}</span>
                        <span className="line-clamp-1 block max-w-[320px] text-[11px] text-outline">{lesson.summary || "بلا ملخص"}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-[12px] text-muted">{unitPath(lesson.unit_id)}</td>
                    <td className="px-3 py-3">
                      <StatusPill status={lesson.status} />
                    </td>
                    <td className="px-3 py-3 font-mono text-[12px] tabular-nums text-outline">v{lesson.published_version}</td>
                    <td className="px-3 py-3 font-mono text-[11px] tabular-nums text-outline" dir="ltr">
                      {new Date(lesson.updated_at).toLocaleDateString("en-GB")}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1">
                        <Link href={`/admin/lessons/edit?id=${lesson.id}`} aria-label="تعديل الدرس" className="rounded-md p-1.5 text-outline hover:bg-brand-soft hover:text-brand">
                          <Icon name="pencil" className="h-4 w-4" />
                        </Link>
                        <button type="button" onClick={() => void duplicate(lesson)} aria-label="نسخ الدرس" className="rounded-md p-1.5 text-outline hover:bg-brand-soft hover:text-brand">
                          <Icon name="copy" className="h-4 w-4" />
                        </button>
                        {lesson.status === "approved" ? (
                          <button type="button" onClick={() => void publish(lesson)} aria-label="نشر الدرس" className="rounded-md p-1.5 text-outline hover:bg-success-soft hover:text-success-ink">
                            <Icon name="check-circle" className="h-4 w-4" />
                          </button>
                        ) : null}
                        {lesson.status === "published" ? (
                          <button type="button" onClick={() => void unpublish(lesson)} aria-label="إخفاء الدرس" className="rounded-md p-1.5 text-outline hover:bg-warning-soft hover:text-warning-ink">
                            <Icon name="eye-off" className="h-4 w-4" />
                          </button>
                        ) : null}
                        <button type="button" onClick={() => setDeleting(lesson)} aria-label="حذف الدرس" className="rounded-md p-1.5 text-outline hover:bg-danger-soft hover:text-danger-ink">
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={creating}
        title="درس جديد"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setCreating(false)}>
              إلغاء
            </Btn>
            <Btn onClick={() => void createLesson()} disabled={busy || !newLevel || !newSubject || !newUnit || !newTitle.trim()} icon="save">
              {busy ? "جارٍ الإنشاء…" : "إنشاء وفتح المحرر"}
            </Btn>
          </>
        }
      >
        <div className="space-y-3">
          {units.length === 0 ? (
            <Notice tone="info">
              لا توجد وحدات بعد. أنشئ الوحدة داخل مادتها أولًا من{" "}
              <Link href="/admin/units" className="font-bold underline">
                صفحة الوحدات
              </Link>
              ، ثم عد لإنشاء الدرس.
            </Notice>
          ) : null}
          <Field label="المستوى">
            <select
              value={newLevel}
              onChange={(e) => pickLevel(e.target.value)}
              className={inputClass}
              aria-label="المستوى الدراسي"
              disabled={!pickerLevels.length}
            >
              <option value="">— اختر المستوى —</option>
              {pickerLevels.map((level) => (
                <option key={level.id} value={level.id}>
                  {level.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="المادة">
            <select
              value={newSubject}
              onChange={(e) => pickSubject(e.target.value)}
              className={inputClass}
              aria-label="المادة"
              disabled={!newLevel || !pickerSubjects.length}
            >
              <option value="">— اختر المادة —</option>
              {pickerSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="الوحدة / المدخل">
            <select
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              className={inputClass}
              aria-label="الوحدة أو المدخل"
              disabled={!newSubject || !pickerUnits.length}
            >
              <option value="">— اختر الوحدة —</option>
              {pickerUnits.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.entry ? `${unit.title} — ${unit.entry}` : unit.title}
                </option>
              ))}
            </select>
            <span className="mt-1 block min-h-[16px] text-[11px] leading-4 text-outline">
              {newUnit ? unitPath(newUnit) : "المسار الكامل للمستوى والمادة والوحدة يظهر هنا بعد الاختيار."}
            </span>
          </Field>
          <Field label="عنوان الدرس">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className={inputClass}
              placeholder="مثال: الكسور المتكافئة"
              autoFocus
            />
          </Field>
          <p className="text-[12px] leading-6 text-outline">يُنشأ الدرس كمسودة، فلا يظهر للمتعلمين حتى تنشره.</p>
        </div>
      </Modal>

      <Confirm
        open={Boolean(deleting)}
        title="حذف الدرس"
        body={<p>سيُحذف «{deleting?.title}» مع أسئلته وسجل إصداراته نهائيًا.</p>}
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
