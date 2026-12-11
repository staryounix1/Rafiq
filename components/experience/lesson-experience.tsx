"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { LessonRenderer } from "@/components/lesson-renderer";
import { Btn, Notice, Panel, Spinner } from "@/components/admin/ui";
import type { LessonBlock, LessonRecord, Question, QuestionType } from "@/lib/content/types";
import { quizzes } from "@/lib/data";
import { useFeatureFlag } from "@/lib/app-config";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import {
  executableFlow,
  loadExperience,
  normalizeExperience,
  stageLabels,
  type ExperienceSettings,
  type StageKey,
} from "@/lib/experience/settings";
import { fetchProgress, isUuid, saveProgress, studentKey, type SavedProgress } from "@/lib/experience/progress";
import { fetchLessonQuestions, submitAnswer } from "@/lib/experience/attempts";

const typeLabels: Record<QuestionType, string> = {
  mcq: "اختيار من متعدد",
  short: "جواب قصير",
  long: "جواب مطوّل",
  problem: "مسألة",
};

const difficultyLabels = { easy: "سهل", medium: "متوسط", hard: "صعب" } as const;

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[،,.;؛]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function grade(question: Question, input: string): boolean {
  const expected = question.answer;
  if (question.type === "mcq") {
    const index = Number(input);
    if (Number.isInteger(index) && index >= 0) {
      if (typeof expected === "number") return index === expected;
      if (typeof expected === "string") {
        const option = question.options[index];
        return normalizeText(expected) === normalizeText(option) || normalizeText(expected) === normalizeText(index);
      }
    }
    return false;
  }
  if (Array.isArray(expected)) {
    return expected.some((candidate) => normalizeText(candidate) === normalizeText(input));
  }
  return normalizeText(expected) === normalizeText(input);
}

function exampleBlocks(blocks: LessonBlock[]): LessonBlock[] {
  return blocks.filter((b) => b.type === "example" || b.type === "formula");
}

function explainBlocks(blocks: LessonBlock[]): LessonBlock[] {
  return blocks.filter((b) => b.type !== "example" && b.type !== "formula");
}

type Attempt = { correct: boolean; attempts: number; earned: number };

export function LessonExperience({
  lessonId,
  lesson,
  back = "/student/lessons",
  title,
  questions: providedQuestions,
  offline = false,
}: {
  lessonId: string;
  lesson: LessonRecord | null;
  back?: string;
  title?: string;
  questions?: Question[];
  offline?: boolean;
}) {
  const [settings, setSettings] = useState<ExperienceSettings>(() => normalizeExperience(null));
  const [questions, setQuestions] = useState<Question[]>(providedQuestions ?? []);
  const [saved, setSaved] = useState<SavedProgress | null>(null);
  const [loading, setLoading] = useState(true);

  const [stageIndex, setStageIndex] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  const [results, setResults] = useState<Record<string, Attempt>>({});
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [stageSummary, setStageSummary] = useState(false);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const saveOnce = useRef(false);
  const interactiveLessons = useFeatureFlag("interactive_lessons");

  useEffect(() => {
    let alive = true;
    (async () => {
      const config = offline ? normalizeExperience(null) : await loadExperience(lessonId);
      let rows: Question[] = providedQuestions ?? [];
      if (!offline && supabaseConfigured && !rows.length) {
        rows = (await fetchLessonQuestions(lessonId)) ?? [];
      }
      if (!rows.length) {
        const quiz = quizzes[lessonId];
        if (quiz) {
          rows = quiz.questions.map((q, i) => ({
            id: `${lessonId}-q${i}`,
            lesson_id: lessonId,
            type: "mcq",
            difficulty: "easy",
            prompt: q.question,
            options: q.options,
            answer: q.answer,
            explanation: null,
            hint: q.hint,
            sort: i,
            points: 1,
          }));
        }
      }
      if (!alive) return;
      setSettings(config);
      setQuestions(rows);
      setLoading(false);
      if (!offline && supabaseConfigured) {
        void supabase.rpc("log_usage", {
          p_event: "lesson_start",
          p_entity: "lesson",
          p_entity_id: isUuid(lessonId) ? lessonId : null,
          p_user_type: "student",
        });
      }
    })();
    return () => {
      alive = false;
    };
  }, [lessonId, offline, providedQuestions]);

  useEffect(() => {
    if (offline) {
      setSaved(null);
      return;
    }
    void fetchProgress().then((list) => setSaved(list.find((p) => p.lesson_id === lessonId) ?? null));
  }, [lessonId, offline]);

  const flow = useMemo(() => executableFlow(settings), [settings]);

  const pools = useMemo(() => {
    const usable = questions.filter(
      (q) => settings.question_types.includes(q.type) && settings.difficulties.includes(q.difficulty),
    );
    const base = usable.length ? usable : questions;
    if (!base.length) return { practice: [] as Question[], final: [] as Question[] };
    const practice = base.slice(0, Math.min(settings.question_count, base.length));
    const rest = base.slice(practice.length);
    const final = (rest.length ? rest : practice).slice(0, Math.min(settings.question_count, (rest.length ? rest : practice).length));
    return { practice, final };
  }, [questions, settings]);

  const stage: StageKey = flow[Math.min(stageIndex, flow.length - 1)] ?? "result";
  const bank = stage === "practice" ? pools.practice : stage === "final_test" ? pools.final : [];
  const current: Question | undefined = bank[qIndex];
  const totalQuestions = pools.practice.length + pools.final.length;
  const maxScore = totalQuestions * settings.points_correct;
  const percent = maxScore ? Math.round((score / maxScore) * 100) : 0;
  const passed = percent >= settings.pass_percent;

  const goStage = useCallback(
    (next: number) => {
      setStageIndex(next);
      setQIndex(0);
      setInput("");
      setChecked(false);
      setCorrect(false);
      setShowHint(false);
      setStageSummary(false);
    },
    [],
  );

  function nextStage() {
    if (stageIndex + 1 >= flow.length) return;
    goStage(stageIndex + 1);
  }

  async function check() {
    if (!current || !input.trim() || checking) return;
    setAnswerError(null);
    setChecking(true);
    // The database grades the answer for a platform question; only a seeded
    // demo question (no server copy) is graded here.
    const graded = await submitAnswer({ lessonId, questionId: current.id, value: input });
    setChecking(false);
    if (!graded && isUuid(current.id)) {
      setAnswerError("تعذّر التحقق من الإجابة الآن. تحقّق من الاتصال ثم أعد المحاولة.");
      return;
    }
    const ok = graded ? graded.correct : grade(current, input);
    const tries = (attempts[current.id] ?? 0) + 1;
    setAttempts((prev) => ({ ...prev, [current.id]: tries }));
    setChecked(true);
    setCorrect(ok);

    const previous = results[current.id];
    const best = Math.max(0, settings.points_correct - settings.points_attempt_penalty * (tries - 1));
    const earned = Math.max(previous?.earned ?? 0, ok ? best : 0);
    if (earned > (previous?.earned ?? 0)) setScore((s) => s + (earned - (previous?.earned ?? 0)));
    setResults((prev) => ({ ...prev, [current.id]: { correct: ok || Boolean(prev[current.id]?.correct), attempts: tries, earned } }));
    if (!ok && settings.feedback_timing !== "immediate") setCorrect(false);
  }

  function retry() {
    setChecked(false);
    setCorrect(false);
    setInput("");
    setShowHint(false);
    setAnswerError(null);
  }

  function nextQuestion() {
    if (!current) return;
    if (qIndex + 1 < bank.length) {
      setQIndex(qIndex + 1);
      setInput("");
      setChecked(false);
      setCorrect(false);
      setShowHint(false);
    } else {
      setStageSummary(true);
    }
  }

  const canRetry = checked && !correct && (attempts[current?.id ?? ""] ?? 0) < settings.max_attempts;
  const blockedByGate =
    checked && !correct && !canRetry && settings.gate.require_correct_to_advance;

  useEffect(() => {
    if (offline || stage !== "result" || saveOnce.current || !lesson) return;
    saveOnce.current = true;
    void saveProgress({
      lessonId,
      score,
      maxScore,
      passed,
      stage: "result",
      answers: Object.entries(results).map(([id, r]) => ({ question: id, ...r })),
    }).then((res) => {
      if (res.ok) {
        setSavedOk(true);
        if (supabaseConfigured) {
          void supabase.rpc("log_usage", {
            p_event: "lesson_complete",
            p_entity: "lesson",
            p_entity_id: isUuid(lessonId) ? lessonId : null,
            p_user_type: "student",
          });
        }
      } else if (res.error && res.error !== "offline") setSavedError(res.error);
    });
  }, [stage, lesson, lessonId, score, maxScore, passed, results, offline]);

  if (!offline && !interactiveLessons) {
    return (
      <Panel className="p-6">
        <Notice tone="info">التجربة التفاعلية موقوفة مؤقتًا من إدارة التطبيق. يمكنك قراءة الدرس من صفحة الدرس.</Notice>
        <Link href={back} className="mt-4 inline-flex text-[13px] font-bold text-brand">
          العودة إلى الدروس
        </Link>
      </Panel>
    );
  }

  if (!lesson) {
    return (
      <Panel className="p-6">
        <Notice tone="error">هذا الدرس غير متاح في النسخة المنشورة بعد.</Notice>
        <Link href={back} className="mt-4 inline-flex text-[13px] font-bold text-brand">
          العودة إلى الدروس
        </Link>
      </Panel>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-outline">
        <Spinner /> جارٍ تحضير التجربة…
      </div>
    );
  }

  const header = (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="text-[11px] font-bold text-coral-deep">تجربة تعلّم تفاعلية</p>
        <h1 className="font-display text-[20px] font-bold text-ink">{title ?? lesson.title}</h1>
      </div>
      <Link href={back} className="inline-flex items-center gap-1 rounded-md border border-surface-high px-3 py-2 text-[12px] font-bold text-muted">
        <Icon name="arrow-right" className="h-4 w-4" /> رجوع
      </Link>
    </div>
  );

  const stepper = (
    <ol className="mb-4 flex flex-wrap gap-1.5">
      {flow.map((key, i) => {
        const state = i < stageIndex ? "done" : i === stageIndex ? "current" : "next";
        return (
          <li
            key={`${key}-${i}`}
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
              state === "current"
                ? "bg-brand text-white"
                : state === "done"
                  ? "bg-success-soft text-success-ink"
                  : "bg-surface-low text-outline"
            }`}
          >
            {i + 1}. {stageLabels[key]}
          </li>
        );
      })}
    </ol>
  );

  const progressBar =
    (stage === "practice" || stage === "final_test") && bank.length ? (
      <div className="mb-4">
        <div className="mb-1 flex justify-between text-[11px] font-bold text-outline">
          <span>
            {stage === "final_test" ? "الاختبار النهائي" : "أسئلة التجربة"} · سؤال {Math.min(qIndex + 1, bank.length)} من {bank.length}
          </span>
          <span>النقاط: {score}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-high">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(qIndex / bank.length) * 100}%` }} />
        </div>
      </div>
    ) : null;

  function renderQuestion() {
    if (!current) {
      return (
        <Panel className="p-6">
          <Notice tone="info">لا توجد أسئلة منشورة تطابق إعدادات التجربة الحالية.</Notice>
          <div className="mt-4">
            <Btn onClick={nextStage} icon="arrow-left">
              المتابعة
            </Btn>
          </div>
        </Panel>
      );
    }

    const tries = attempts[current.id] ?? 0;
    const revealFeedback = settings.feedback_timing === "immediate" && checked;
    const previous = results[current.id];

    return (
      <Panel className="p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] font-bold text-outline">
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-brand">{typeLabels[current.type]}</span>
          <span className="rounded-full bg-surface-low px-2 py-0.5">{difficultyLabels[current.difficulty]}</span>
          <span>محاولة {Math.min(tries + (checked ? 0 : 1), settings.max_attempts)} من {settings.max_attempts}</span>
        </div>

        <p className="text-[16px] font-bold leading-8 text-ink">{current.prompt}</p>

        {settings.show_hints && current.hint ? (
          <div className="mt-3">
            {showHint ? (
              <p className="rounded-md bg-amber-soft px-3 py-2 text-[13px] leading-7 text-amber-deep">
                <span className="font-bold">تلميح: </span>
                {current.hint}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="inline-flex items-center gap-1 text-[12px] font-bold text-amber-deep"
              >
                <Icon name="lightbulb" className="h-4 w-4" /> أظهر تلميحًا
              </button>
            )}
          </div>
        ) : null}

        <div className="mt-4 space-y-2">
          {current.type === "mcq" ? (
            current.options.map((option, i) => {
              const selected = input === String(i);
              const isRight = checked && selected && correct;
              const isWrongPick = checked && selected && !correct;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={checked && (correct || tries >= settings.max_attempts)}
                  onClick={() => setInput(String(i))}
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2.5 text-right text-[14px] transition ${
                    isRight
                      ? "border-success bg-success-soft text-success-ink"
                      : isWrongPick
                        ? "border-danger bg-danger-soft text-danger-ink"
                        : selected
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-line bg-white text-muted hover:border-brand-tint"
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-bold">
                    {["أ", "ب", "ج", "د", "هـ"][i] ?? String(i + 1)}
                  </span>
                  {option}
                </button>
              );
            })
          ) : current.type === "short" ? (
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={checked && (correct || tries >= settings.max_attempts)}
              placeholder="اكتب جوابك هنا"
              className="block w-full rounded-md border border-line bg-white px-3 py-2.5 text-[15px] text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          ) : (
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={checked && (correct || tries >= settings.max_attempts)}
              rows={4}
              placeholder="اشرح حلّك خطوة بخطوة"
              className="block w-full rounded-md border border-line bg-white px-3 py-2.5 text-[15px] leading-7 text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          )}
        </div>

        {revealFeedback ? (
          <div
            className={`mt-4 rounded-lg px-3 py-3 text-[13px] leading-7 ${
              correct ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink"
            }`}
          >
            <p className="flex items-center gap-1 font-bold">
              <Icon name={correct ? "check-circle" : "x"} className="h-4 w-4" />
              {correct ? "إجابة صحيحة" : "إجابة غير صحيحة"}
            </p>
            {!correct && current.explanation ? <p className="mt-1">{current.explanation}</p> : null}
            {correct ? <p className="mt-1">+{previous?.earned ?? 0} نقطة</p> : null}
            {!correct && !canRetry && !isUuid(current.id) ? (
              <p className="mt-1">
                الإجابة الصحيحة: <span className="font-bold">{answerText(current)}</span>
              </p>
            ) : null}
          </div>
        ) : null}

        {settings.feedback_timing !== "immediate" && checked ? (
          <p className="mt-3 text-[12px] font-bold text-outline">تم تسجيل إجابتك. سيظهر التصحيح في نهاية هذه المرحلة.</p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {!checked ? (
            <Btn onClick={check} icon="check" disabled={!input.trim() || checking}>
              {checking ? "جارٍ التحقق…" : "تحقّق من الإجابة"}
            </Btn>
          ) : correct ? (
            <Btn onClick={nextQuestion} icon="arrow-left">
              {qIndex + 1 < bank.length ? "السؤال التالي" : "إنهاء المرحلة"}
            </Btn>
          ) : canRetry ? (
            <>
              {settings.feedback_timing === "immediate" && settings.stages.some((s) => s.key === "retry" && s.enabled) ? (
                <Btn onClick={retry} icon="refresh">
                  محاولة جديدة
                </Btn>
              ) : (
                <Btn onClick={nextQuestion} icon="arrow-left">
                  المتابعة
                </Btn>
              )}
            </>
          ) : blockedByGate ? (
            <>
              <Btn
                onClick={() => {
                  const explainAt = flow.indexOf("explain");
                  goStage(explainAt >= 0 ? explainAt : stageIndex);
                }}
                icon="book-open"
              >
                أعد قراءة الشرح
              </Btn>
              <Btn variant="ghost" onClick={nextQuestion}>
                تجاوز السؤال
              </Btn>
            </>
          ) : (
            <Btn onClick={nextQuestion} icon="arrow-left">
              {qIndex + 1 < bank.length ? "السؤال التالي" : "إنهاء المرحلة"}
            </Btn>
          )}
          <span className="text-[12px] text-outline">النقاط المحصّلة: {score}</span>
        </div>
        {answerError ? (
          <p className="mt-3 rounded-md bg-surface-high px-3 py-2 text-[12px] font-bold text-danger-ink">{answerError}</p>
        ) : null}
      </Panel>
    );
  }

  function answerText(question: Question): string {
    if (question.type === "mcq") {
      const idx = typeof question.answer === "number" ? question.answer : Number(question.answer);
      return Number.isInteger(idx) && question.options[idx] ? question.options[idx] : String(question.answer ?? "");
    }
    return Array.isArray(question.answer) ? question.answer.join(" / ") : String(question.answer ?? "");
  }

  const stageSummaryPanel = (
    <Panel className="p-5">
      <p className="text-[15px] font-bold text-ink">ملخص التصحيح</p>
      <ul className="mt-3 space-y-2">
        {bank.map((q) => {
          const r = results[q.id];
          return (
            <li key={q.id} className="rounded-md border border-surface-high px-3 py-2 text-[13px]">
              <p className="line-clamp-2 font-bold text-ink">{q.prompt}</p>
              <p className={`mt-1 font-bold ${r?.correct ? "text-success-ink" : "text-danger-ink"}`}>
                {r?.correct ? `صحيح · ${r.earned} نقطة` : "لم يُحلّ بعد"}
              </p>
              {!r?.correct && q.explanation ? <p className="mt-1 text-outline">{q.explanation}</p> : null}
            </li>
          );
        })}
      </ul>
      <div className="mt-4">
        <Btn onClick={nextStage} icon="arrow-left">
          {flow[stageIndex + 1] === "result" ? "عرض النتيجة" : "المرحلة التالية"}
        </Btn>
      </div>
    </Panel>
  );

  return (
    <div className="pb-8">
      {header}
      {stepper}
      {progressBar}

      {stage === "explain" ? (
        <Panel className="p-5">
          <LessonRenderer blocks={explainBlocks(lesson.content ?? [])} />
          {lesson.objectives?.length ? (
            <div className="mt-4 rounded-md bg-brand-soft px-3 py-2">
              <p className="text-[12px] font-bold text-brand">أهداف الدرس</p>
              <ul className="mt-1 list-inside list-disc text-[13px] leading-7 text-brand">
                {lesson.objectives.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {saved ? (
            <p className="mt-4 text-[12px] text-outline">
              آخر نتيجة محفوظة: {saved.score} من {saved.max_score} · {saved.passed ? "ناجح" : "قيد التحسّن"}
            </p>
          ) : null}
          <div className="mt-5">
            <Btn onClick={nextStage} icon="arrow-left">
              فهمت، تابع
            </Btn>
          </div>
        </Panel>
      ) : null}

      {stage === "examples" ? (
        <Panel className="p-5">
          {exampleBlocks(lesson.content ?? []).length ? (
            <LessonRenderer blocks={exampleBlocks(lesson.content ?? [])} />
          ) : (
            <Notice tone="info">لا توجد أمثلة مضافة لهذا الدرس بعد.</Notice>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Btn onClick={nextStage} icon="arrow-left">
              تابع إلى التطبيق
            </Btn>
            <Btn
              variant="ghost"
              onClick={() => {
                const idx = flow.indexOf("explain");
                goStage(idx >= 0 ? idx : stageIndex);
              }}
            >
              راجع الشرح
            </Btn>
          </div>
        </Panel>
      ) : null}

      {(stage === "practice" || stage === "final_test") && !stageSummary ? renderQuestion() : null}
      {(stage === "practice" || stage === "final_test") && stageSummary ? stageSummaryPanel : null}

      {stage === "result" ? (
        <div className="space-y-4">
          <Panel className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[12px] font-bold text-coral">النتيجة النهائية</p>
                <p className="font-display text-[28px] font-bold text-ink">
                  {score} <span className="text-[15px] text-outline">/ {maxScore} نقطة</span>
                </p>
                <p className="text-[13px] font-bold text-muted">{percent}% · النجاح من {settings.pass_percent}%</p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-[13px] font-bold ${
                  passed ? "bg-success-soft text-success-ink" : "bg-amber-soft text-amber-deep"
                }`}
              >
                {passed ? "ناجح" : "يحتاج مراجعة"}
              </span>
            </div>
            <p className="mt-3 rounded-md bg-brand-soft px-3 py-2 text-[14px] font-bold text-brand">
              {settings.encouragement[Math.min(settings.encouragement.length - 1, passed ? 0 : 1)] ?? "واصل التقدم"}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {[
                ["أسئلة التجربة", String(pools.practice.length)],
                ["أسئلة الاختبار", String(pools.final.length)],
                ["المحاولات", String(Object.values(results).reduce((n, r) => n + r.attempts, 0))],
                ["المجاب الصحيح", String(Object.values(results).filter((r) => r.correct).length)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-surface-high p-2">
                  <p className="text-[18px] font-bold text-brand">{value}</p>
                  <p className="text-[11px] text-outline">{label}</p>
                </div>
              ))}
            </div>
            {savedOk ? (
              <p className="mt-3 text-[12px] font-bold text-success-ink">تم تسجيل النتيجة والتقدم في حسابك.</p>
            ) : savedError ? (
              <p className="mt-3 text-[12px] text-outline">لم يُحفظ التقدم على الخادم ({savedError}).</p>
            ) : !isUuid(lessonId) ? (
              <p className="mt-3 text-[12px] text-outline">هذا درس تجريبي، لذلك يُحفظ التقدم محليًا فقط.</p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <Btn
                onClick={() => {
                  saveOnce.current = false;
                  setResults({});
                  setAttempts({});
                  setScore(0);
                  setStageSummary(false);
                  goStage(0);
                }}
                icon="refresh"
              >
                أعد التجربة
              </Btn>
              <Link
                href={back}
                className="inline-flex min-h-[40px] items-center rounded-md border border-surface-high px-3.5 text-[13px] font-bold text-muted"
              >
                العودة إلى الدروس
              </Link>
            </div>
          </Panel>

          <Panel title="مراجعة الأسئلة" className="p-0">
            <ul className="divide-y divide-surface-high">
              {[...pools.practice, ...pools.final]
                .filter((q, i, arr) => arr.findIndex((x) => x.id === q.id) === i)
                .map((q) => {
                  const r = results[q.id];
                  return (
                    <li key={q.id} className="px-4 py-3">
                      <p className="text-[13px] font-bold text-ink">{q.prompt}</p>
                      <p className={`mt-1 text-[12px] font-bold ${r?.correct ? "text-success-ink" : "text-danger-ink"}`}>
                        {r?.correct ? `صحيح · ${r.earned} نقطة` : "لم تُجب إجابة صحيحة"}
                      </p>
                      {!r?.correct && !isUuid(q.id) ? (
                        <p className="mt-1 text-[12px] leading-6 text-outline">
                          الإجابة الصحيحة: {answerText(q)}
                          {q.explanation ? ` — ${q.explanation}` : ""}
                        </p>
                      ) : null}
                      {!r?.correct && isUuid(q.id) && q.explanation ? (
                        <p className="mt-1 text-[12px] leading-6 text-outline">{q.explanation}</p>
                      ) : null}
                    </li>
                  );
                })}
            </ul>
          </Panel>

          <p className="text-[11px] text-outline">مفتاح الحفظ: {studentKey() || "غير متاح"}</p>
        </div>
      ) : null}
    </div>
  );
}
