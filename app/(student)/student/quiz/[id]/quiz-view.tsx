"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { ExplorerQuiz } from "@/components/experience/explorer-quiz";
import { JuniorQuiz } from "@/components/experience/junior-quiz";
import { useStudentTheme } from "@/components/platform/student-catalog";
import { Progress, Screen, Skeleton, toneStyles } from "@/components/ui";
import { lessons, quizzes, subjects } from "@/lib/data";

export default function QuizView() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const quiz = quizzes[id];
  const lesson = lessons.find((l) => l.id === id);
  const subject = subjects.find((s) => s.id === lesson?.subjectId);
  const { catalog, theme, settled } = useStudentTheme();

  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [done, setDone] = useState(false);

  const total = quiz?.questions.length ?? 0;
  const score = useMemo(
    () => answers.reduce((acc, a, i) => acc + (quiz && a === quiz.questions[i].answer ? 1 : 0), 0),
    [answers, quiz],
  );

  // Until the level answers, a neutral screen stands in: showing the standard
  // quiz first and swapping it is exactly the flash this replaces.
  if (!settled) {
    return (
      <div className="min-h-dvh bg-[#FFF7EE] px-5 pb-8 pt-6" aria-busy="true">
        <Skeleton className="h-9 w-9 rounded-full" />
        <Skeleton className="mt-6 h-6 w-2/3" />
        <Skeleton className="mt-5 h-[58px] w-full rounded-[20px]" />
        <Skeleton className="mt-2.5 h-[58px] w-full rounded-[20px]" />
        <Skeleton className="mt-2.5 h-[58px] w-full rounded-[20px]" />
      </div>
    );
  }

  // Grades 4–6 get the Explorer challenge, preschool to third year the
  // «البراعم» quiz; older levels keep this view.
  if (theme === "junior" && quiz) {
    return <JuniorQuiz quiz={quiz} back="/student/lessons" />;
  }

  if (theme === "explorer" && quiz) {
    return <ExplorerQuiz quiz={quiz} back="/student/lessons" />;
  }

  if (!quiz) {
    return (
      <Screen>
        <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <span className="icon-bubble h-14 w-14 bg-surface-mid text-outline">
            <Icon name="clipboard" size={26} />
          </span>
          <p className="mt-3 font-display text-[17px] font-semibold">الاختبار غير متاح بعد</p>
          <p className="mt-1 text-[12px] leading-6 text-muted">أكمِل شرح الدرس أولاً، ثم سيظهر الاختبار هنا.</p>
          <Link href="/student/lessons" className="btn-primary mt-4">
            العودة إلى الدروس
          </Link>
        </main>
      </Screen>
    );
  }

  const q = quiz.questions[idx];
  const isLast = idx === total - 1;
  const pct = done ? 100 : Math.round((idx / total) * 100);

  if (done) {
    const percent = Math.round((score / total) * 100);
    const passed = percent >= 50;
    return (
      <Screen>
        <header className="flex items-center justify-between px-5 pt-5">
          <Link href={`/student/lessons/${id}`} aria-label="إغلاق" className="flex h-10 w-10 items-center justify-center rounded-full border border-surface-high bg-white">
            <Icon name="x" size={19} />
          </Link>
          <span className="font-display text-[14px] font-semibold">النتيجة</span>
          <span className="h-10 w-10" />
        </header>
        <main className="flex-1 px-5 pb-8 pt-6">
          <div className="animate-pop rounded-xl border border-surface-high bg-white p-5 text-center">
            <span className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${passed ? "bg-amber-soft text-amber-deep" : "bg-coral-soft text-coral-deep"}`}>
              <Icon name={passed ? "trophy" : "target"} size={38} />
            </span>
            <p className="mt-3 font-display text-[24px] font-semibold">{passed ? "أحسنت يا بطل!" : "محاولة جيدة!"}</p>
            <p className="mt-1 text-[12px] text-muted">
              أجبت بشكل صحيح على {score} من {total} أسئلة
            </p>
            <div className="mt-4 inline-flex items-baseline gap-1 rounded-full bg-brand-soft px-4 py-2">
              <span className="font-display text-[30px] font-semibold text-brand">{percent}</span>
              <span className="text-[12px] font-bold text-brand/60">%</span>
            </div>
            <div className="mt-4 flex justify-center gap-1">
              {Array.from({ length: 3 }).map((_, i) => (
                <Icon key={i} name="star" size={26} className={i < (percent >= 90 ? 3 : percent >= 60 ? 2 : 1) ? "text-amber" : "text-surface-high"} strokeWidth={1.5} />
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-amber-soft px-2 py-2.5">
                <p className="font-display text-[15px] font-semibold text-amber-ink">+{passed ? 50 : 20}</p>
                <p className="text-[9.5px] text-amber-deep/70">نقطة</p>
              </div>
              <div className="rounded-lg bg-success-soft px-2 py-2.5">
                <p className="font-display text-[15px] font-semibold text-success">+2</p>
                <p className="text-[9.5px] text-success/70">سلسلة الأيام</p>
              </div>
            </div>
          </div>

          <p className="mt-5 text-[12px] font-bold text-muted">مراجعة الإجابات</p>
          <div className="mt-2 space-y-2">
            {quiz.questions.map((item, i) => {
              const ok = answers[i] === item.answer;
              return (
                <div key={i} className={`rounded-lg border p-3 ${ok ? "border-success/30 bg-success-soft/40" : "border-coral/30 bg-coral-wash"}`}>
                  <div className="flex items-start gap-2">
                    <Icon name={ok ? "check-circle" : "x"} size={16} className={`mt-0.5 shrink-0 ${ok ? "text-success" : "text-danger"}`} />
                    <div>
                      <p className="text-[11.5px] font-bold leading-5">{item.question}</p>
                      <p className="mt-1 text-[10.5px] text-muted">
                        الصحيح: <span className="font-bold">{item.options[item.answer]}</span>
                        {!ok ? ` · إجابتك: ${answers[i] !== undefined ? item.options[answers[i]] : "—"}` : null}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setAnswers([]);
                setIdx(0);
                setSelected(null);
                setChecked(false);
                setDone(false);
              }}
              className="btn-secondary"
            >
              <Icon name="play" size={15} />
              إعادة المحاولة
            </button>
            <Link href="/student/achievements" className="btn-primary">
              <Icon name="trophy" size={15} />
              إنجازاتي
            </Link>
          </div>
          <Link href={`/student/lessons/${id}`} className="btn-ghost mt-1 w-full">
            العودة إلى الدرس
          </Link>
        </main>
      </Screen>
    );
  }

  return (
    <Screen>
      <header className="px-5 pt-5">
        <div className="flex items-center justify-between">
          <Link href={`/student/lessons/${id}`} aria-label="إغلاق" className="flex h-9 w-9 items-center justify-center rounded-full border border-surface-high bg-white">
            <Icon name="x" size={18} />
          </Link>
          <div className="text-center">
            <p className="text-[10px] font-bold text-outline">تحدّي {subject?.name}</p>
            <p className="font-display text-[13px] font-semibold">
              السؤال {idx + 1} من {total}
            </p>
          </div>
          <span className="flex h-9 items-center gap-1 rounded-full bg-amber-soft px-2.5 text-[11px] font-bold text-amber-deep">
            <Icon name="zap" size={13} />
            +50
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Progress value={pct} tone="coral" height="h-2" />
          <span className="w-8 text-left text-[10px] font-bold text-outline">{pct}%</span>
        </div>
      </header>

      <main className="flex flex-1 flex-col px-5 pb-6 pt-6">
        <div className={`rounded-xl ${toneStyles.coral.soft} px-3 py-2 text-center`}>
          <p className="text-[10.5px] font-bold text-coral-deep">{quiz.title}</p>
        </div>

        <h1 className="mt-5 font-display text-[21px] font-semibold leading-[1.6]">{q.question}</h1>

        <div className="mt-4 space-y-2.5">
          {q.options.map((opt, i) => {
            const picked = selected === i;
            const correct = checked && i === q.answer;
            const wrong = checked && picked && i !== q.answer;
            return (
              <button
                key={i}
                type="button"
                disabled={checked}
                aria-pressed={picked}
                onClick={() => {
                  if (checked) return;
                  setSelected(i);
                  setChecked(true);
                  setAnswers((a) => {
                    const next = [...a];
                    next[idx] = i;
                    return next;
                  });
                }}
                className={`flex w-full items-center gap-3 rounded-xl border-2 px-3.5 py-3.5 text-right transition ${
                  correct
                    ? "border-success bg-success-soft"
                    : wrong
                      ? "border-danger bg-danger-soft"
                      : picked
                        ? "border-brand bg-brand-soft"
                        : "border-surface-high bg-white hover:border-brand-tint"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display text-[13px] font-bold ${
                    correct
                      ? "bg-success text-white"
                      : wrong
                        ? "bg-danger text-white"
                        : picked
                          ? "bg-brand text-white"
                          : "bg-surface-low text-outline"
                  }`}
                >
                  {correct ? <Icon name="check" size={15} /> : wrong ? <Icon name="x" size={15} /> : ["أ", "ب", "ج", "د"][i]}
                </span>
                <span className="flex-1 font-display text-[17px] font-medium" dir="rtl">
                  {opt}
                </span>
              </button>
            );
          })}
        </div>

        {checked ? (
          <div className={`mt-4 animate-rise rounded-xl p-3.5 ${selected === q.answer ? "bg-success-soft" : "bg-coral-soft"}`}>
            <p className={`flex items-center gap-1.5 text-[12px] font-bold ${selected === q.answer ? "text-success" : "text-coral-deep"}`}>
              <Icon name={selected === q.answer ? "check-circle" : "lightbulb"} size={15} />
              {selected === q.answer ? "إجابة صحيحة، أحسنت!" : "ليست هذه الإجابة"}
            </p>
            <p className="mt-1 text-[11.5px] leading-6 text-muted">{q.hint}</p>
          </div>
        ) : null}

        <div className="mt-auto pt-5">
          <button
            type="button"
            disabled={!checked}
            onClick={() => {
              if (!checked) return;
              if (isLast) {
                setDone(true);
                return;
              }
              setIdx((i) => i + 1);
              setSelected(null);
              setChecked(false);
            }}
            className="btn-primary w-full"
          >
            {isLast ? "عرض النتيجة" : "السؤال التالي"}
            <Icon name="arrow-left" size={16} />
          </button>
        </div>
      </main>
    </Screen>
  );
}
