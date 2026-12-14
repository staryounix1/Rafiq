"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/icon";
import { supabase } from "@/lib/supabase";
import {
  STATUS_META,
  clampMinutes,
  emptyPlan,
  emptySession,
  parsePlan,
  planFromPastedText,
  qualityReport,
  totalMinutes,
  type LessonPlan,
  type LessonStatus,
} from "@/lib/admin/lesson-plan";
import { LessonEditorPanels, type QuestionRow } from "@/components/admin/lesson-editor-panels";
import { LessonLivePreview } from "@/components/admin/lesson-live-preview";
import {
  GhostButton,
  StudioField,
  StudioInput,
  StudioSelect,
  StudioTabs,
} from "@/components/admin/lesson-studio-fields";

type CycleRow = { id: string; name: string; sort?: number };
type LevelRow = { id: string; name: string; cycle_id: string | null; active?: boolean; sort?: number };
type SubjectRow = { id: string; name: string; level_id: string | null; sort?: number };
type UnitRow = { id: string; title: string; entry?: string | null; subject_id: string | null; sort?: number };

type Draft = {
  id: string | null;
  cycleId: string;
  levelId: string;
  subjectId: string;
  unitId: string;
  title: string;
  summary: string;
  duration: number;
  objectives: string[];
  plan: LessonPlan;
  status: LessonStatus;
  slug: string | null;
};

const TABS = [
  { key: "objectives", label: "الأهداف التعلمية", icon: "target" },
  { key: "sessions", label: "تفصيل الحصص", icon: "layers" },
  { key: "activities", label: "الأنشطة والوسائط", icon: "play" },
  { key: "assessment", label: "التقويم والأسئلة", icon: "clipboard" },
];

const EMPTY_DRAFT: Draft = {
  id: null,
  cycleId: "",
  levelId: "",
  subjectId: "",
  unitId: "",
  title: "",
  summary: "",
  duration: 45,
  objectives: [],
  plan: emptyPlan(),
  status: "draft",
  slug: null,
};

const bySort = <T extends { sort?: number; name?: string; title?: string }>(a: T, b: T) => {
  const diff = (a.sort ?? 0) - (b.sort ?? 0);
  if (diff !== 0) return diff;
  return (a.name ?? a.title ?? "").localeCompare(b.name ?? b.title ?? "", "ar");
};

function draftPayload(draft: Draft) {
  return {
    unit_id: draft.unitId,
    title: draft.title.trim(),
    summary: draft.summary.trim() || null,
    duration: clampMinutes(draft.duration, 45),
    objectives: draft.objectives.map((item) => item.trim()).filter(Boolean),
    plan: { sessions: draft.plan.sessions },
  };
}

function snapshotOf(draft: Draft) {
  return JSON.stringify(draftPayload(draft));
}

/** The same lesson row without the editorial plan (for a database before 0024). */
function withoutPlan(lesson: ReturnType<typeof draftPayload>) {
  return {
    unit_id: lesson.unit_id,
    title: lesson.title,
    summary: lesson.summary,
    duration: lesson.duration,
    objectives: lesson.objectives,
  };
}

/** Until migration 0024 is applied, PostgREST does not know the `plan` column. */
function isMissingPlanColumn(message: string | undefined) {
  if (!message) return false;
  return /plan/i.test(message) && /(column|schema cache|does not exist)/i.test(message);
}

export function LessonStudio() {
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");

  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [cycles, setCycles] = useState<CycleRow[]>([]);
  const [levels, setLevels] = useState<LevelRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState("objectives");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [openSessions, setOpenSessions] = useState<string[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [extractOpen, setExtractOpen] = useState(false);
  const [extractText, setExtractText] = useState("");
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishNote, setPublishNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(snapshotOf(EMPTY_DRAFT));
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [questionsState, setQuestionsState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [planUnsupported, setPlanUnsupported] = useState(false);

  const previewRef = useRef<HTMLDivElement | null>(null);

  const patch = useCallback((next: Partial<Draft>) => {
    setDraft((prev) => ({ ...prev, ...next }));
  }, []);

  const notify = useCallback((tone: "success" | "error", text: string) => {
    setToast({ tone, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [cycleRes, levelRes, subjectRes, unitRes] = await Promise.all([
        supabase.from("cycles").select("id,name,sort"),
        supabase.from("levels").select("id,name,cycle_id,active,sort"),
        supabase.from("subjects").select("id,name,level_id,sort"),
        supabase.from("units").select("id,title,entry,subject_id,sort"),
      ]);

      if (cancelled) return;

      const failure = cycleRes.error ?? levelRes.error ?? subjectRes.error ?? unitRes.error;
      if (failure) {
        setLoadError(failure.message);
        setLoading(false);
        return;
      }

      const levelRows = (levelRes.data ?? []) as LevelRow[];
      const subjectRows = (subjectRes.data ?? []) as SubjectRow[];
      const unitRows = (unitRes.data ?? []) as UnitRow[];
      setCycles(((cycleRes.data ?? []) as CycleRow[]).sort(bySort));
      setLevels(levelRows.sort(bySort));
      setSubjects(subjectRows.sort(bySort));
      setUnits(unitRows.sort(bySort));

      if (!editId) {
        setLoading(false);
        return;
      }

      const lessonRes = await supabase.from("lessons").select("*").eq("id", editId).maybeSingle();
      if (cancelled) return;
      if (lessonRes.error) {
        setLoadError(lessonRes.error.message);
        setLoading(false);
        return;
      }
      if (!lessonRes.data) {
        setLoadError("لم يُعثر على الدرس. ربما حُذف أو لا تملك صلاحية قراءته.");
        setLoading(false);
        return;
      }

      const lesson = lessonRes.data as Record<string, unknown>;
      const unit = unitRows.find((row) => row.id === lesson.unit_id) ?? null;
      const subject = subjectRows.find((row) => row.id === unit?.subject_id) ?? null;
      const level = levelRows.find((row) => row.id === subject?.level_id) ?? null;
      const cycle = ((cycleRes.data ?? []) as CycleRow[]).find((row) => row.id === level?.cycle_id) ?? null;

      const plan = parsePlan(lesson.plan);
      const objectives = Array.isArray(lesson.objectives)
        ? (lesson.objectives as unknown[]).filter((item): item is string => typeof item === "string")
        : [];

      setDraft({
        id: String(lesson.id),
        cycleId: cycle?.id ?? "",
        levelId: level?.id ?? "",
        subjectId: subject?.id ?? "",
        unitId: (lesson.unit_id as string) ?? "",
        title: (lesson.title as string) ?? "",
        summary: (lesson.summary as string) ?? "",
        duration: clampMinutes(lesson.duration, 45),
        objectives,
        plan,
        status: ((lesson.status as LessonStatus) ?? "draft") as LessonStatus,
        slug: (lesson.slug as string) ?? null,
      });
      setSessionId(plan.sessions[0]?.id ?? null);
      setOpenSessions(plan.sessions.length === 1 ? [plan.sessions[0].id] : []);
      setSavedSnapshot(
        snapshotOf({
          ...EMPTY_DRAFT,
          unitId: (lesson.unit_id as string) ?? "",
          title: (lesson.title as string) ?? "",
          summary: (lesson.summary as string) ?? "",
          duration: clampMinutes(lesson.duration, 45),
          objectives,
          plan,
        }),
      );
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [editId]);

  // Questions come from the same RPC the full editor uses.
  const reloadQuestions = useCallback(async (lessonId: string) => {
    setQuestionsState("loading");
    const { data, error } = await supabase.rpc("lesson_question_bank", { p_lesson_id: lessonId });
    if (error) {
      setQuestionsState("error");
      return;
    }
    const rows = (data ?? []) as QuestionRow[];
    setQuestions(rows);
    setQuestionsState("ready");
  }, []);

  useEffect(() => {
    if (!draft.id) return;
    void reloadQuestions(draft.id);
  }, [draft.id, reloadQuestions]);

  const cycleOptions = useMemo(
    () => cycles.map((cycle) => ({ value: cycle.id, label: cycle.name })),
    [cycles],
  );

  const levelOptions = useMemo(
    () =>
      levels
        .filter((level) => level.cycle_id === draft.cycleId)
        .map((level) => ({ value: level.id, label: level.name })),
    [levels, draft.cycleId],
  );

  const subjectOptions = useMemo(
    () =>
      subjects
        .filter((subject) => subject.level_id === draft.levelId)
        .map((subject) => ({ value: subject.id, label: subject.name })),
    [subjects, draft.levelId],
  );

  const unitOptions = useMemo(
    () =>
      units
        .filter((unit) => unit.subject_id === draft.subjectId)
        .map((unit) => ({
          value: unit.id,
          label: `${unit.entry ? `${unit.entry} · ` : ""}${unit.title}`,
        })),
    [units, draft.subjectId],
  );

  const cycleName = cycles.find((row) => row.id === draft.cycleId)?.name ?? "";
  const levelName = levels.find((row) => row.id === draft.levelId)?.name ?? "";
  const subjectName = subjects.find((row) => row.id === draft.subjectId)?.name ?? "";
  const unitName = units.find((row) => row.id === draft.unitId)?.title ?? "";
  const unitPath = [cycleName, levelName, subjectName, unitName].filter(Boolean).join(" · ");

  const quality = useMemo(
    () =>
      qualityReport({
        unitId: draft.unitId,
        title: draft.title,
        summary: draft.summary,
        duration: draft.duration,
        objectives: draft.objectives,
        plan: draft.plan,
      }),
    [draft],
  );

  const dirty = snapshotOf(draft) !== savedSnapshot;

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function pickCycle(value: string) {
    patch({ cycleId: value, levelId: "", subjectId: "", unitId: "" });
  }

  function pickLevel(value: string) {
    patch({ levelId: value, subjectId: "", unitId: "" });
  }

  function pickSubject(value: string) {
    patch({ subjectId: value, unitId: "" });
  }

  function setSessionCount(next: number) {
    const target = Math.max(0, Math.min(12, next));
    const sessions = [...draft.plan.sessions];
    while (sessions.length > target) sessions.pop();
    while (sessions.length < target) sessions.push(emptySession(sessions.length + 1));
    patch({ plan: { sessions } });
    if (sessions.length > 0 && !sessions.some((session) => session.id === sessionId)) {
      setSessionId(sessions[sessions.length - 1].id);
    }
  }

  function validate(): string | null {
    if (!draft.unitId) return "اختر الوحدة من الإطار المنهجي قبل الحفظ.";
    if (draft.title.trim().length < 3) return "اكتب عنوانًا للدرس.";
    return null;
  }

  async function persist(options: { silent?: boolean } = {}): Promise<string | null> {
    const problem = validate();
    if (problem) {
      notify("error", problem);
      setTab("objectives");
      return null;
    }

    const payload = draftPayload(draft);
    if (draft.id) {
      let { error } = await supabase.from("lessons").update(payload).eq("id", draft.id);

      // A database without migration 0024 does not know `plan`: save the rest of
      // the lesson and say so, instead of losing the whole save.
      if (error && isMissingPlanColumn(error.message)) {
        ({ error } = await supabase.from("lessons").update(withoutPlan(payload)).eq("id", draft.id));
        if (!error) {
          setPlanUnsupported(true);
          if (!options.silent) {
            notify("error", "حُفظ الدرس، لكن خطة الحصص لم تُحفظ: طبّق الترحيل 0024 على قاعدة البيانات.");
          }
        }
      }

      if (error) {
        notify("error", `لم يُحفظ: ${error.message}`);
        return null;
      }
      setSavedSnapshot(snapshotOf(draft));
      setLastSavedAt(new Date());
      if (!options.silent && !planUnsupported) notify("success", "حُفظت التعديلات على الدرس.");
      return draft.id;
    }

    const slug = `rafiq-${Date.now().toString(36)}`;
    const insertRow = {
      ...payload,
      slug,
      status: "draft",
      content: [],
      skills: [],
    };
    let { data, error } = await supabase.from("lessons").insert(insertRow).select("id,status").single();

    if (error && isMissingPlanColumn(error.message)) {
      ({ data, error } = await supabase.from("lessons").insert(withoutPlan(insertRow)).select("id,status").single());
      if (!error) setPlanUnsupported(true);
    }

    if (error || !data) {
      notify("error", `لم يُحفظ: ${error?.message ?? "خطأ غير معروف"}`);
      return null;
    }

    const created = { ...draft, id: data.id as string, slug, status: (data.status as LessonStatus) ?? "draft" };
    setDraft(created);
    setSavedSnapshot(snapshotOf(created));
    setLastSavedAt(new Date());
    if (!options.silent) {
      notify(
        "success",
        planUnsupported
          ? "أُنشئت المسودة بلا خطة الحصص: طبّق الترحيل 0024 لتُحفظ الحصص والمراحل."
          : "أُنشئت المسودة. يمكنك الآن النشر أو إكمال الحصص.",
      );
    }
    return created.id;
  }

  async function saveDraft() {
    setSaving(true);
    try {
      await persist();
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setPublishing(true);
    try {
      const id = await persist({ silent: true });
      if (!id) return;

      const { data: current, error: statusError } = await supabase
        .from("lessons")
        .select("status")
        .eq("id", id)
        .single();
      if (statusError) {
        notify("error", `تعذّر التحقق من حالة الدرس: ${statusError.message}`);
        return;
      }

      let status = (current?.status as LessonStatus) ?? "draft";
      const note = publishNote.trim() || null;

      if (status !== "approved" && status !== "published") {
        const submitted = await supabase.rpc("submit_lesson_for_review", { p_lesson_id: id, p_note: note });
        if (submitted.error) {
          notify("error", `تعذّر إرسال الدرس للمراجعة: ${submitted.error.message}`);
          return;
        }
        const approved = await supabase.rpc("approve_lesson", { p_lesson_id: id, p_note: note });
        if (approved.error) {
          notify("error", `تعذّر اعتماد الدرس: ${approved.error.message}`);
          return;
        }
        status = "approved";
      }

      if (status !== "published") {
        const published = await supabase.rpc("publish_lesson", { p_lesson_id: id, p_note: note });
        if (published.error) {
          notify("error", `تعذّر النشر: ${published.error.message}`);
          return;
        }
      }

      patch({ status: "published" });
      setSavedSnapshot(snapshotOf(draft));
      setPublishOpen(false);
      setPublishNote("");
      notify("success", "نُشر الدرس — التلاميذ يرونه الآن في منصتهم.");
    } finally {
      setPublishing(false);
    }
  }

  function applyExtraction() {
    const parsed = planFromPastedText(extractText);
    if (parsed.objectives.length === 0 && parsed.sessions.length === 0) {
      notify("error", "لم يُعثر على أهداف أو حصص في النص. كل هدف في سطر، وكل حصة تبدأ بكلمة «الحصة».");
      return;
    }
    const mergedObjectives = Array.from(new Set([...draft.objectives.filter((item) => item.trim()), ...parsed.objectives]));
    const mergedSessions = [...draft.plan.sessions, ...parsed.sessions];
    patch({ objectives: mergedObjectives, plan: { sessions: mergedSessions } });
    if (parsed.sessions.length > 0) setSessionId(parsed.sessions[0].id);
    setExtractOpen(false);
    setExtractText("");
    setTab(parsed.sessions.length > 0 ? "sessions" : "objectives");
    notify("success", `استُخرج ${parsed.objectives.length} هدف و${parsed.sessions.length} حصة من النص.`);
  }

  function openPreview() {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setPreviewOpen(true);
  }

  const statusMeta = STATUS_META[draft.status] ?? STATUS_META.draft;

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] space-y-3 px-3 py-5 sm:px-5">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-white/5" />
        <div className="grid gap-3 lg:grid-cols-[300px_minmax(0,1fr)_330px]">
          <div className="h-[420px] animate-pulse rounded-2xl bg-white/[0.03]" />
          <div className="h-[520px] animate-pulse rounded-2xl bg-white/[0.03]" />
          <div className="h-[560px] animate-pulse rounded-2xl bg-white/[0.03]" />
        </div>
      </div>
    );
  }

  const previewRail = (
    <div className="space-y-3">
      <section className="exec-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-300">
            <Icon name="smartphone" size={13} className="text-emerald-400" />
            تجربة التلميذ
          </p>
          <span className="flex items-center gap-1 text-[10px] text-emerald-300/80">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            مباشر
          </span>
        </div>
        <div className="studio-aura p-3">
          <LessonLivePreview
            title={draft.title}
            summary={draft.summary}
            unitPath={unitPath}
            subjectName={subjectName}
            levelName={levelName}
            objectives={draft.objectives}
            plan={draft.plan}
            activeSessionId={sessionId}
            onSelectSession={setSessionId}
          />
        </div>
      </section>

      <section className="exec-card p-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/10 text-amber-300">
            <Icon name="trophy" size={15} />
          </span>
          <p className="text-[11.5px] font-semibold text-slate-300">مؤشر الجودة والمطابقة</p>
        </div>

        <div className="mt-3 flex items-end justify-between">
          <p className="text-[30px] font-extrabold leading-none tabular-nums text-emerald-400">
            {quality.score}
            <span className="text-[13px] font-semibold text-slate-500">/100</span>
          </p>
          <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-400">
            {totalMinutes(draft.plan)} دقيقة
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-500 transition-all duration-300"
            style={{ width: `${quality.score}%` }}
          />
        </div>
        <p className="mt-2 text-[10.5px] text-slate-400">{quality.verdict}</p>

        {quality.missing.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {quality.missing.slice(0, 3).map((item) => (
              <li key={item.key} className="flex items-start gap-1.5 text-[10.5px] leading-5">
                <Icon name="circle" size={9} className="mt-1.5 shrink-0 text-amber-400/80" />
                <span className="min-w-0 break-words">
                  <span className="block text-slate-300">{item.label}</span>
                  <span className="block text-slate-500">{item.hint}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 flex items-center gap-1.5 text-[10.5px] text-emerald-300">
            <Icon name="check-circle" size={12} /> كل عناصر الجودة مكتملة.
          </p>
        )}
      </section>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1500px] px-3 pb-24 pt-3 sm:px-5 lg:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <nav aria-label="مسار التصفح" className="flex items-center gap-1.5 text-[10.5px] text-slate-500">
            <Link href="/admin" className="hover:text-slate-300">
              لوحة التحكم
            </Link>
            <Icon name="chevron-left" size={11} />
            <Link href="/admin/lessons" className="hover:text-slate-300">
              المحتوى التعليمي
            </Link>
            <Icon name="chevron-left" size={11} />
            <span className="text-slate-300">{draft.id ? "تعديل درس" : "إنشاء درس جديد"}</span>
          </nav>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-[19px] font-extrabold tracking-tight text-slate-50">
              {draft.id ? "تحرير الدرس" : "استوديو الدرس الجديد"}
            </h1>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] ${statusMeta.tone}`}>{statusMeta.label}</span>
            {dirty ? (
              <span className="text-[10px] text-amber-300/80">تغييرات غير محفوظة</span>
            ) : lastSavedAt ? (
              <span className="text-[10px] text-slate-500">
                آخر حفظ {lastSavedAt.toLocaleTimeString("ar-MA", { hour: "2-digit", minute: "2-digit" })}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GhostButton icon="eye" onClick={openPreview}>
            معاينة تجربة التلميذ
          </GhostButton>
          <GhostButton icon="save" onClick={() => void saveDraft()} disabled={saving}>
            {saving ? "جارٍ الحفظ…" : "حفظ كمسودة"}
          </GhostButton>
          <button
            type="button"
            onClick={() => setPublishOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-l from-emerald-400 to-teal-500 px-4 text-[12.5px] font-bold text-[#04121a] shadow-lg shadow-emerald-500/20 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            <Icon name="send" size={15} strokeWidth={2.1} />
            نشر الدرس الآن
          </button>
        </div>
      </header>

      <section className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-400/20 bg-gradient-to-l from-violet-500/[0.12] via-violet-500/[0.06] to-transparent p-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-200">
            <Icon name="sparkles" size={15} />
          </span>
          <p className="min-w-0 text-[11px] leading-5 text-slate-300">
            <span className="font-semibold text-slate-100">مساعد بناء الدرس:</span> الصق نص جذاذة الوزارة (PDF) ليُستخرج
            الأهداف وعناوين الحصص تلقائيًا.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setExtractOpen(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/20 px-3 text-[11.5px] font-semibold text-violet-100 transition hover:bg-violet-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/60"
        >
          <Icon name="sparkles" size={13} />
          استخراج من النص
        </button>
      </section>

      {planUnsupported ? (
        <p className="mt-2 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/[0.08] px-3 py-2 text-[11px] leading-5 text-amber-200">
          <Icon name="warning" size={13} className="mt-1 shrink-0" />
          خطة الحصص والمراحل لا تُحفظ بعد: عمود <code className="mx-1 font-mono">plan</code> غير مطبَّق على قاعدة البيانات.
          بقية الدرس تُحفظ طبيعيًا؛ طبّق الترحيل <span className="font-semibold">0024_lesson_plan.sql</span> لِتُحفظ الحصص.
        </p>
      ) : null}

      {loadError ? (
        <section className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/30 bg-rose-500/[0.08] px-3 py-2 text-[11px] leading-5 text-rose-100">
          <p className="flex min-w-0 items-start gap-2">
            <Icon name="warning" size={13} className="mt-1 shrink-0 text-rose-300" />
            <span className="min-w-0">
              <span className="font-semibold">تعذّر تحميل الإطار المنهجي.</span>{" "}
              <span className="text-rose-200/80">{loadError}</span>
            </span>
          </p>
          <div className="flex items-center gap-2">
            <GhostButton onClick={() => window.location.reload()} icon="refresh">
              إعادة المحاولة
            </GhostButton>
            <Link
              href="/admin/lessons"
              className="inline-flex min-h-[32px] items-center rounded-lg border border-white/10 px-3 text-[11px] font-semibold text-slate-200 transition hover:bg-white/5"
            >
              العودة إلى الدروس
            </Link>
          </div>
        </section>
      ) : null}

      <div className="mt-3 grid gap-3 lg:grid-cols-[300px_minmax(0,1fr)_330px]">
        <section className="exec-card h-fit p-3 lg:sticky lg:top-3">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-300">
              <Icon name="settings" size={13} className="text-emerald-400" />
              الإطار المنهجي والإعدادات
            </p>
          </div>

          <div className="mt-3 space-y-2.5">
            <StudioField label="السلك" htmlFor="studio-cycle">
              <StudioSelect
                label="السلك"
                value={draft.cycleId}
                placeholder="اختر السلك"
                options={cycleOptions}
                onChange={pickCycle}
              />
            </StudioField>

            <StudioField label="المستوى" hint={draft.cycleId ? undefined : "اختر السلك أولًا"}>
              <StudioSelect
                label="المستوى"
                value={draft.levelId}
                placeholder="اختر المستوى"
                disabled={!draft.cycleId}
                options={levelOptions}
                onChange={pickLevel}
              />
            </StudioField>

            <StudioField label="المادة" hint={draft.levelId ? `${subjectOptions.length} مادة متاحة` : "اختر المستوى أولًا"}>
              <StudioSelect
                label="المادة"
                value={draft.subjectId}
                placeholder="اختر المادة"
                disabled={!draft.levelId}
                options={subjectOptions}
                onChange={pickSubject}
              />
            </StudioField>

            <StudioField label="الوحدة / المدخل" hint={draft.subjectId ? `${unitOptions.length} وحدة` : "اختر المادة أولًا"}>
              <StudioSelect
                label="الوحدة"
                value={draft.unitId}
                placeholder="اختر الوحدة"
                disabled={!draft.subjectId}
                options={unitOptions}
                onChange={(value) => patch({ unitId: value })}
              />
            </StudioField>
          </div>

          <div className="my-3 h-px bg-white/10" />

          <div className="space-y-2.5">
            <StudioField label="عنوان الدرس" htmlFor="studio-title">
              <StudioInput
                label="عنوان الدرس"
                value={draft.title}
                placeholder="مثال: سورة الفاتحة"
                icon="book"
                onChange={(value) => patch({ title: value })}
              />
            </StudioField>

            <StudioField label="خلاصة التلميذ" hint="سطران يظهران تحت العنوان في التطبيق">
              <textarea
                aria-label="خلاصة التلميذ"
                className="studio-input studio-scroll min-h-[64px] resize-y"
                value={draft.summary}
                placeholder="مدخل التزكية: القرآن الكريم — آداب التلاوة"
                onChange={(event) => patch({ summary: event.target.value })}
              />
            </StudioField>

            <div className="grid grid-cols-2 gap-2">
              <StudioField label="عدد الحصص">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#080c11]/70 px-1">
                  <button
                    type="button"
                    aria-label="حذف حصة"
                    onClick={() => setSessionCount(draft.plan.sessions.length - 1)}
                    disabled={draft.plan.sessions.length === 0}
                    className="flex h-10 w-10 items-center justify-center text-slate-400 transition hover:text-white disabled:opacity-30"
                  >
                    <Icon name="x" size={14} />
                  </button>
                  <span className="text-[13px] font-bold tabular-nums text-slate-100">{draft.plan.sessions.length}</span>
                  <button
                    type="button"
                    aria-label="إضافة حصة"
                    onClick={() => setSessionCount(draft.plan.sessions.length + 1)}
                    className="flex h-10 w-10 items-center justify-center text-emerald-300 transition hover:text-emerald-200"
                  >
                    <Icon name="plus" size={14} />
                  </button>
                </div>
              </StudioField>

              <StudioField label="المدة (دقيقة)">
                <StudioInput
                  label="المدة التقديرية لكل حصة"
                  type="number"
                  value={draft.duration}
                  icon="clock"
                  onBlur={() => patch({ duration: clampMinutes(draft.duration, 45) })}
                  onChange={(value) => patch({ duration: clampMinutes(value, draft.duration) })}
                />
              </StudioField>
            </div>
          </div>

          {unitPath ? (
            <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-white/10 bg-white/[0.02] px-2.5 py-2 text-[10px] leading-4 text-slate-400">
              <Icon name="layers" size={11} className="mt-0.5 shrink-0 text-emerald-400/80" />
              {unitPath}
            </p>
          ) : null}

          {draft.id ? (
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
              <Link
                href={`/admin/lessons/edit?id=${draft.id}`}
                className="text-[10.5px] text-slate-400 underline-offset-4 hover:text-slate-200 hover:underline"
              >
                المحرر الكامل (المحتوى والأسئلة)
              </Link>
              {draft.status === "published" ? (
                <Link href="/student/lessons" className="text-[10.5px] text-emerald-300 hover:text-emerald-200">
                  في منصة التلميذ ↗
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className="exec-card flex min-h-[520px] flex-col overflow-hidden">
          <StudioTabs tabs={TABS} active={tab} onChange={setTab} label="أقسام الدرس" />
          <div className="studio-scroll max-h-[calc(100vh-220px)] overflow-y-auto p-3">
            <LessonEditorPanels
              tab={tab}
              objectives={draft.objectives}
              onObjectives={(next) => patch({ objectives: next })}
              plan={draft.plan}
              onPlan={(next) => patch({ plan: next })}
              sessionId={sessionId}
              onSelectSession={setSessionId}
              openSessions={openSessions}
              onToggleSession={(id) =>
                setOpenSessions((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
              }
              lessonId={draft.id}
              status={draft.status}
              questions={questions}
              questionsState={questionsState}
            />
          </div>
        </section>

        <div ref={previewRef} className="hidden lg:block">
          {previewRail}
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className={`studio-enter fixed bottom-5 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[12px] shadow-2xl ${
            toast.tone === "success"
              ? "border-emerald-400/30 bg-[#0b1a15] text-emerald-200"
              : "border-rose-400/30 bg-[#1a0b0e] text-rose-200"
          }`}
        >
          <Icon name={toast.tone === "success" ? "check-circle" : "warning"} size={15} />
          {toast.text}
        </div>
      ) : null}

      {previewOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="معاينة تجربة التلميذ"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 p-4 backdrop-blur-sm lg:hidden"
        >
          <div className="mx-auto w-full max-w-[360px]">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[12px] font-semibold text-slate-200">معاينة التلميذ</p>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="إغلاق المعاينة"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-slate-300"
              >
                <Icon name="x" size={16} />
              </button>
            </div>
            {previewRail}
          </div>
        </div>
      ) : null}

      {extractOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="استخراج من جذاذة الوزارة"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="studio-enter mt-10 w-full max-w-lg rounded-2xl border border-white/10 bg-[#0f141b] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-bold text-slate-100">استخراج من جذاذة الوزارة</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-400">
                  الصق نص الجذاذة: كل هدف في سطر (أو مرقّم)، وكل حصة تبدأ بكلمة «الحصة».
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExtractOpen(false)}
                aria-label="إغلاق"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400 hover:text-white"
              >
                <Icon name="x" size={15} />
              </button>
            </div>
            <textarea
              aria-label="نص الجذاذة"
              value={extractText}
              onChange={(event) => setExtractText(event.target.value)}
              placeholder={"الحصة الأولى: الاستماع والفهم\n1. أن يتعرف المتعلم آداب التلاوة\n2. أن يستنتج المعنى الإجمالي للسورة"}
              className="studio-input studio-scroll mt-3 min-h-[180px] resize-y leading-6"
            />
            <div className="mt-3 flex justify-end gap-2">
              <GhostButton onClick={() => setExtractOpen(false)}>إلغاء</GhostButton>
              <button
                type="button"
                onClick={applyExtraction}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-500 px-4 text-[12.5px] font-semibold text-white transition hover:bg-violet-400"
              >
                <Icon name="sparkles" size={14} /> استخراج
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {publishOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="نشر الدرس"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="studio-enter mt-10 w-full max-w-md rounded-2xl border border-white/10 bg-[#0f141b] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-bold text-slate-100">نشر الدرس الآن</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-400">
                  سيُحفظ الدرس، ثم يُعتمد ويُنشر في منصة التلميذ مباشرة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                aria-label="إغلاق"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400 hover:text-white"
              >
                <Icon name="x" size={15} />
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
              <span className="text-[11px] text-slate-400">مؤشر الجودة</span>
              <span className="text-[13px] font-bold tabular-nums text-emerald-400">{quality.score}/100</span>
            </div>

            {quality.missing.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {quality.missing.map((item) => (
                  <li key={item.key} className="flex items-start gap-1.5 text-[10.5px] leading-5 text-slate-400">
                    <Icon name="circle" size={8} className="mt-1.5 shrink-0 text-amber-400/80" />
                    {item.label}
                  </li>
                ))}
              </ul>
            ) : null}

            <textarea
              aria-label="ملاحظة النشر"
              value={publishNote}
              onChange={(event) => setPublishNote(event.target.value)}
              placeholder="ملاحظة النشر (اختياري)"
              className="studio-input mt-3 min-h-[64px] resize-y"
            />

            <div className="mt-3 flex justify-end gap-2">
              <GhostButton onClick={() => setPublishOpen(false)} disabled={publishing}>
                إلغاء
              </GhostButton>
              <button
                type="button"
                onClick={() => void publish()}
                disabled={publishing}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-l from-emerald-400 to-teal-500 px-4 text-[12.5px] font-bold text-[#04121a] transition hover:brightness-110 disabled:opacity-60"
              >
                <Icon name="send" size={14} />
                {publishing ? "جارٍ النشر…" : "اعتماد ونشر"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
