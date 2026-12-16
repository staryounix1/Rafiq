"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LessonsBoard, type BoardCounts } from "@/components/admin/lessons-board";
import { supabase } from "@/lib/supabase";
import type { LessonRecord, LevelRecord, UnitRecord, SubjectRecord, Question } from "@/lib/content/types";

type UnitRow = UnitRecord & { entry?: string | null };

export default function LessonsPage() {
  const router = useRouter();
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [levels, setLevels] = useState<LevelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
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
      setUnits((u.data ?? []) as UnitRow[]);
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
      const unit = units.find((u) => u.id === unitId);
      if (!unit) return "—";
      const subject = subjects.find((s) => s.id === unit.subject_id);
      const level = subject ? levels.find((l) => l.id === subject.level_id) : undefined;
      const entry = unit.entry ? ` (${unit.entry})` : "";
      return `${level ? `المستوى ${level.sort} — ${level.name}` : "بلا مستوى"} · ${subject?.name ?? "بلا مادة"} · ${unit.title}${entry}`;
    },
    [units, subjects, levels],
  );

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

  const counts = useMemo<BoardCounts>(
    () => ({
      all: lessons.length,
      published: lessons.filter((l) => l.status === "published").length,
      approved: lessons.filter((l) => l.status === "approved").length,
      in_review: lessons.filter((l) => l.status === "in_review").length,
      draft: lessons.filter((l) => l.status === "draft").length,
      ai_draft: lessons.filter((l) => l.status === "ai_draft").length,
      hidden: lessons.filter((l) => l.status === "hidden").length,
    }),
    [lessons],
  );

  function askAgent(prompt?: string) {
    router.push(prompt ? `/admin/agent?prompt=${encodeURIComponent(prompt)}` : "/admin/agent");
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
      levels={levels}
      subjects={subjects}
      units={units}
      lessons={lessons}
      filtered={filtered}
      unitPath={unitPath}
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
      onDuplicate={(lesson) => void duplicate(lesson)}
      onPublish={(lesson) => void publish(lesson)}
      onUnpublish={(lesson) => void unpublish(lesson)}
      onAskDelete={setDeleting}
      onAskAgent={askAgent}
      deleting={{ lesson: deleting, onClose: () => setDeleting(null), onConfirm: () => void remove() }}
    />
  );
}
