"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { cn } from "@/components/ui";
import type { Quiz } from "@/lib/data";

// The Explorer challenge: a high-energy round with three hearts, a combo
// counter and an explanation sheet. XP here is the session score only — the
// app stores attempts elsewhere, so nothing is written from this screen.

const LETTERS = ["أ", "ب", "ج", "د"];

export function ExplorerQuiz({ quiz, back }: { quiz: Quiz; back: string }) {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [hearts, setHearts] = useState(3);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [done, setDone] = useState(false);

  const total = quiz.questions.length;
  const question = quiz.questions[idx];
  const correctCount = useMemo(
    () => answers.reduce<number>((sum, answer, i) => sum + (answer === quiz.questions[i].answer ? 1 : 0), 0),
    [answers, quiz.questions],
  );
  const isCorrect = checked && selected === question?.answer;

  const check = () => {
    if (selected === null) return;
    const right = selected === question.answer;
    setChecked(true);
    setAnswers((list) => {
      const next = [...list];
      next[idx] = selected;
      return next;
    });
    if (right) {
      const streak = combo + 1;
      setCombo(streak);
      setBest((value) => Math.max(value, streak));
    } else {
      setCombo(0);
      setHearts((value) => Math.max(0, value - 1));
    }
  };

  const next = () => {
    const outOfHearts = !isCorrect && hearts <= 0;
    if (idx >= total - 1 || outOfHearts) {
      setDone(true);
      return;
    }
    setIdx(idx + 1);
    setSelected(null);
    setChecked(false);
  };

  const restart = () => {
    setIdx(0);
    setSelected(null);
    setChecked(false);
    setAnswers([]);
    setHearts(3);
    setCombo(0);
    setBest(0);
    setDone(false);
  };

  if (done) {
    const xp = correctCount * 20;
    const passed = correctCount * 2 >= total;
    return (
      <div className="theme-explorer flex min-h-dvh flex-col px-5 pb-10 pt-6 sm:px-8">
        <div className="ex-card animate-pop mx-auto mt-6 w-full max-w-[560px] overflow-hidden text-center">
          <div className="ex-gradient relative px-5 pb-12 pt-7 text-white">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
              <Icon name={passed ? "trophy" : "compass"} size={38} />
            </span>
            <p className="mt-3 text-[11px] font-bold tracking-[0.14em] text-white/70">نهاية التحدي</p>
            <h1 className="mt-1 font-display text-[24px] font-bold">
              {passed ? "أحسنت أيها المستكشف" : "محاولة جيدة"}
            </h1>
          </div>
          <div className="relative -mt-8 px-5 pb-5">
            <div className="ex-card p-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[10.5px] font-bold text-[color:var(--ex-muted)]">الإجابات</p>
                  <p className="mt-1 font-display text-[20px] font-bold tabular-nums text-[color:var(--ex-ink)]">
                    {correctCount}/{total}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-bold text-[color:var(--ex-muted)]">أفضل متتالية</p>
                  <p className="mt-1 font-display text-[20px] font-bold tabular-nums text-[color:var(--ex-ink)]">
                    ×{Math.max(1, best)}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-bold text-[color:var(--ex-muted)]">نقاط الجلسة</p>
                  <p className="mt-1 font-display text-[20px] font-bold tabular-nums text-[color:var(--ex-brand-2)]">
                    {xp}
                  </p>
                </div>
              </div>
              <p className="mt-3 rounded-2xl bg-[color:var(--ex-surface)] p-3 text-[11.5px] leading-6 text-[color:var(--ex-muted)]">
                نقاط الجلسة تُحسب داخل التحدي فقط؛ تقدّمك المحفوظ يبقى في دروسك.
              </p>
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={restart}
                className="ex-gradient flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full text-[13px] font-bold text-white shadow-[var(--ex-shadow)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]"
              >
                <Icon name="refresh" size={16} />
                أعد المحاولة
              </button>
              <Link
                href={back}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[color:var(--ex-line)] text-[13px] font-bold text-[color:var(--ex-ink)]"
              >
                العودة للمسار
                <Icon name="map" size={16} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="theme-explorer flex min-h-dvh items-center justify-center px-6 text-center text-[13px] text-[color:var(--ex-muted)]">
        لا توجد أسئلة في هذا التحدي بعد.
      </div>
    );
  }

  return (
    <div className="theme-explorer min-h-dvh pb-28">
      <header className="ex-gradient relative overflow-hidden rounded-b-[28px] px-4 pb-5 pt-4 text-white sm:px-6">
        <div className="flex items-center justify-between">
          <Link
            href={back}
            aria-label="الخروج من التحدي"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Icon name="x" size={18} />
          </Link>
          <div className="flex items-center gap-1" aria-label={`القلوب المتبقية ${hearts} من 3`}>
            {[0, 1, 2].map((i) => (
              <Icon
                key={i}
                name={i < hearts ? "heart" : "heart-off"}
                size={18}
                className={i < hearts ? "text-[#FB7185]" : "text-white/40"}
              />
            ))}
          </div>
          <span className="flex h-9 items-center rounded-full bg-white/15 px-3 text-[11px] font-bold tabular-nums ring-1 ring-white/25">
            السؤال {idx + 1} من {total}
          </span>
        </div>
        <div className="mt-4 flex gap-1" aria-hidden>
          {quiz.questions.map((item, i) => (
            <span
              key={item.question}
              className={cn(
                "h-1.5 flex-1 rounded-full transition",
                i < idx ? "bg-[#F7C948]" : i === idx ? "bg-white" : "bg-white/25",
              )}
            />
          ))}
        </div>
        {combo > 1 ? (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-2.5 py-1 text-[10.5px] font-bold text-[color:var(--ex-gold-ink)]">
            <Icon name="zap" size={12} />
            متتالية ×{combo}
          </p>
        ) : null}
      </header>

      <main className="px-4 pt-4 sm:px-6">
        <article key={idx} className="ex-card animate-rise p-4" aria-labelledby="quiz-prompt">
          <p className="text-[10.5px] font-bold tracking-[0.12em] text-[color:var(--ex-brand-2)]">{quiz.title}</p>
          <h1
            id="quiz-prompt"
            className="mt-1.5 font-display text-[18px] font-bold leading-snug text-[color:var(--ex-ink)]"
          >
            {question.question}
          </h1>
          <div className="mt-4 space-y-2.5">
            {question.options.map((option, i) => {
              const chosen = selected === i;
              const answer = checked && i === question.answer;
              const wrong = checked && chosen && i !== question.answer;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={chosen}
                  disabled={checked}
                  onClick={() => setSelected(i)}
                  className={cn(
                    "flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-start text-[13.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]",
                    answer && "border-[color:var(--ex-green)] bg-[color:var(--ex-green-soft)] text-[color:var(--ex-green)]",
                    wrong && "border-[color:var(--ex-danger)] bg-[color:var(--ex-danger-soft)] text-[color:var(--ex-danger)]",
                    !checked && chosen && "border-[color:var(--ex-brand-2)] bg-[color:var(--ex-brand-soft)] text-[color:var(--ex-brand)]",
                    !checked && !chosen && "border-[color:var(--ex-line)] bg-white text-[color:var(--ex-ink)] hover:border-[color:var(--ex-brand-2)]",
                    checked && !answer && !wrong && "border-[color:var(--ex-line)] bg-white text-[color:var(--ex-muted)]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[12px] font-bold",
                      answer
                        ? "bg-[color:var(--ex-green)] text-white"
                        : wrong
                          ? "bg-[color:var(--ex-danger)] text-white"
                          : chosen
                            ? "ex-gradient text-white"
                            : "bg-[color:var(--ex-surface)] text-[color:var(--ex-muted)]",
                    )}
                  >
                    {answer ? <Icon name="check" size={15} /> : wrong ? <Icon name="x" size={15} /> : LETTERS[i]}
                  </span>
                  <span className="min-w-0 flex-1">{option}</span>
                </button>
              );
            })}
          </div>
        </article>

        <div aria-live="polite" className="mt-3">
          {checked ? (
            <section
              className="animate-rise rounded-[var(--ex-radius)] border p-3.5"
              style={
                isCorrect
                  ? { background: "var(--ex-green-soft)", borderColor: "rgba(8,122,85,0.35)" }
                  : { background: "var(--ex-danger-soft)", borderColor: "rgba(179,38,30,0.3)" }
              }
            >
              <p
                className="inline-flex items-center gap-1.5 text-[11.5px] font-bold"
                style={{ color: isCorrect ? "var(--ex-green)" : "var(--ex-danger)" }}
              >
                <Icon name={isCorrect ? "check-circle" : "lightbulb"} size={15} />
                {isCorrect ? "إجابة صحيحة" : hearts > 0 ? "ليست صحيحة، انظر التلميح" : "انتهت القلوب"}
              </p>
              <p className="mt-1.5 text-[12.5px] leading-6 text-[color:var(--ex-ink)]">{question.hint}</p>
            </section>
          ) : null}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[color:var(--ex-line)] bg-white/95 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur sm:px-6">
        <div className="mx-auto max-w-[560px]">
          {checked ? (
            <button
              type="button"
              onClick={next}
              className="ex-gradient flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-bold text-white shadow-[var(--ex-shadow)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]"
            >
              {idx >= total - 1 || (!isCorrect && hearts <= 0) ? "عرض النتيجة" : "السؤال التالي (+20 XP)"}
              <Icon name="chevron-left" size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={check}
              disabled={selected === null}
              className="ex-gradient flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-bold text-white shadow-[var(--ex-shadow)] transition disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]"
            >
              تحقق من الإجابة
              <Icon name="target" size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
