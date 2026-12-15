"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LessonsBoard } from "@/components/admin/lessons-board";
import { supabase } from "@/lib/supabase";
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
        label: `${short} · ${unit.title}${entry}`,
        path: `${short} · ${subject?.name ?? "بلا مادة"} · ${unit.title}${entry}`,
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
          .sort(
            (a, b) => a.subjectSort - b.subjectSort || a.unitSort - b.unitSort || a.label.localeCompare(b.label, "ar"),
          )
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
    setNewUnit(subject ? (firstUnitOf(subject.id)?.id ?? "") : "");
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

  const counts = useMemo(
    () => ({
      all: lessons.length,
      published: lessons.filter((l) => l.status === "published").length,
      draft: lessons.filter((l) => l.status === "draft").length,
      hidden: lessons.filter((l) => l.status === "hidden").length,
    }),
    [lessons],
  );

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
    const { error: rpcError } = await supabase.rpc("publish_lesson", {
      p_lesson_id: lesson.id,
      p_note: "نشر سريع من القائمة",
    });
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

  return (
    <LessonsBoard
      lessons={lessons}
      filtered={filtered}
      unitPath={unitPath}
      unitGroups={unitGroups}
      counts={counts}
      query={query}
      onQuery={setQuery}
      status={status}
      onStatus={setStatus}
      unitFilter={unitFilter}
      onUnitFilter={setUnitFilter}
      loading={loading}
      error={error}
      flash={flash}
      busy={busy}
      onRefresh={() => void load()}
      onCreate={openCreate}
      onDuplicate={(lesson) => void duplicate(lesson)}
      onPublish={(lesson) => void publish(lesson)}
      onUnpublish={(lesson) => void unpublish(lesson)}
      onAskDelete={setDeleting}
      creating={{
        open: creating,
        title: newTitle,
        level: newLevel,
        subject: newSubject,
        unit: newUnit,
        levels: pickerLevels.map((l) => ({ id: l.id, label: `${l.sort} — ${l.name}` })),
        subjects: pickerSubjects.map((s) => ({ id: s.id, name: s.name })),
        units: pickerUnits.map((u) => ({ id: u.id, title: u.title })),
        onTitle: setNewTitle,
        onLevel: pickLevel,
        onSubject: pickSubject,
        onUnit: setNewUnit,
        onClose: () => setCreating(false),
        onSubmit: () => void createLesson(),
      }}
      deleting={{ lesson: deleting, onClose: () => setDeleting(null), onConfirm: () => void remove() }}
    />
  );
}
