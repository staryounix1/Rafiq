"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { useExplorerChrome } from "@/components/explorer-nav";
import {
  BabMansourArt,
  BoltTrophyArt,
  BulbArt,
  HeartArt,
  TrophyCupArt,
} from "@/components/platform/explorer-art";
import { cn } from "@/components/ui";
import type { Quiz } from "@/lib/data";

// The Explorer challenge: a high-energy round with three hearts, a combo
// counter and an explanation sheet. XP here is the session score only — the
// app stores attempts elsewhere, so nothing is written from this screen.

const LETTERS = ["A", "B", "C", "D"];

// Arabic numerals around a slash are separate bidi runs, so «٣/٧» would read
// as «٧/٣» in an RTL line. Isolate each fraction so it keeps its order.
const FRACTION = /([٠-٩\d]+)\s*\/\s*([٠-٩\d]+)/g;

function MathText({ children }: { children: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of children.matchAll(FRACTION)) {
    const at = match.index ?? 0;
    if (at > last) parts.push(children.slice(last, at));
    parts.push(
      <bdi key={`${at}-${match[0]}`} dir="ltr" className="inline-block">
        {match[1]}/{match[2]}
      </bdi>,
    );
    last = at + match[0].length;
  }
  if (last < children.length) parts.push(children.slice(last));
  return <>{parts.length ? parts : children}</>;
}

export function ExplorerQuiz({ quiz, back }: { quiz: Quiz; back: string }) {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [hearts, setHearts] = useState(3);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [done, setDone] = useState(false);
  useExplorerChrome();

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
      <div className="theme-explorer flex min-h-dvh flex-col px-4 pb-10 pt-6 sm:px-8">
        <div className="ex-card animate-pop mx-auto mt-6 w-full max-w-[560px] overflow-hidden text-center">
          <div className="relative overflow-hidden px-5 pb-12 pt-7">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 50% 0%, rgba(255,215,94,0.28), transparent 62%), linear-gradient(160deg, rgba(13,68,82,0.9), rgba(6,39,48,0.95))",
              }}
            />
            <div className="relative">
              <span className="ex-gold mx-auto flex h-20 w-20 items-center justify-center rounded-full">
                {passed ? <TrophyCupArt className="h-14 w-14" /> : <BoltTrophyArt className="h-14 w-14" />}
              </span>
              <p className="mt-3 text-[10.5px] font-extrabold tracking-[0.16em] text-white/70">نهاية التحدي</p>
              <h1 className="mt-1 font-display text-[24px] font-extrabold text-white">
                {passed ? "أحسنت أيها المستكشف" : "محاولة جيدة"}
              </h1>
              <p className="mt-1 text-[11.5px] font-bold text-[color:var(--ex-muted)]">
                {passed ? "خطوة أخرى على خريطة مغربك" : "كل محاولة تقرّبك من الكنز"}
              </p>
            </div>
          </div>
          <div className="relative -mt-8 px-4 pb-5">
            <div className="ex-card p-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-white/[0.05] p-2.5">
                  <p className="text-[10px] font-bold text-[color:var(--ex-muted)]">الإجابات</p>
                  <p className="mt-1 font-display text-[19px] font-extrabold tabular-nums text-white">
                    {correctCount}/{total}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.05] p-2.5">
                  <p className="text-[10px] font-bold text-[color:var(--ex-muted)]">أفضل متتالية</p>
                  <p className="mt-1 font-display text-[19px] font-extrabold tabular-nums text-white">
                    ×{Math.max(1, best)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.05] p-2.5">
                  <p className="text-[10px] font-bold text-[color:var(--ex-muted)]">نقاط الجلسة</p>
                  <p className="mt-1 font-display text-[19px] font-extrabold tabular-nums text-[color:var(--ex-gold-bright)]">
                    {xp}
                  </p>
                </div>
              </div>
              <p className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-[11px] leading-6 text-[color:var(--ex-muted)]">
                نقاط الجلسة تُحسب داخل التحدي فقط؛ تقدّمك المحفوظ يبقى في دروسك.
              </p>
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={restart}
                className="ex-gold flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full text-[13px] font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
              >
                <Icon name="refresh" size={16} />
                أعد المحاولة
              </button>
              <Link
                href={back}
                className="ex-chip flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full text-[13px] font-bold text-white"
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
      <header className="px-4 pt-4 sm:px-6">
        <div className="mx-auto flex max-w-[560px] items-center justify-between gap-2">
          <Link
            href={back}
            aria-label="الخروج من التحدي"
            className="ex-chip flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
          >
            <Icon name="x" size={17} />
          </Link>
          <div className="flex items-center gap-1" aria-label={`القلوب المتبقية ${hearts} من 3`}>
            {[0, 1, 2].map((i) => (
              <HeartArt key={i} filled={i < hearts} className="h-6 w-6" />
            ))}
          </div>
          {combo > 1 ? (
            <span className="ex-gold inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-extrabold">
              <Icon name="zap" size={12} />
              Combo ×{combo}
            </span>
          ) : (
            <span className="h-9 w-[68px]" aria-hidden />
          )}
        </div>

        <div className="ex-chip mx-auto mt-3 flex max-w-[560px] items-center gap-2 rounded-full p-1.5">
          <span className="whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-extrabold tabular-nums text-white">
            السؤال {idx + 1} من {total}
          </span>
          <div className="flex flex-1 gap-1 pe-1" aria-hidden>
            {quiz.questions.map((item, i) => (
              <span
                key={item.question}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition",
                  i < idx ? "ex-gold" : i === idx ? "bg-white" : "bg-white/20",
                )}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="px-4 pt-4 sm:px-6">
        <div className="mx-auto max-w-[560px]">
          <article key={idx} className="ex-card animate-rise overflow-hidden" aria-labelledby="quiz-prompt">
            <div className="flex items-stretch border-b border-white/10">
              <div className="min-w-0 flex-1 p-3.5">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[color:var(--ex-gold-bright)]">
                  {quiz.title}
                </p>
                <h1
                  id="quiz-prompt"
                  className="mt-1.5 font-display text-[16px] font-extrabold leading-snug text-white sm:text-[17px]"
                >
                  <MathText>{question.question}</MathText>
                </h1>
              </div>
              <div className="relative w-[38%] max-w-[170px] shrink-0 overflow-hidden">
                <BabMansourArt className="h-full min-h-[118px] w-full object-cover" />
                <span className="ex-gold absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[18px] font-extrabold">
                  ؟
                </span>
              </div>
            </div>

            <div className="space-y-2.5 p-3.5">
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
                      "flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-start text-[13.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]",
                      answer && "ex-correct text-white",
                      wrong && "ex-wrong text-white",
                      !checked && chosen && "border-[color:var(--ex-gold-bright)] bg-[rgba(255,215,94,0.14)] text-white",
                      !checked &&
                        !chosen &&
                        "border-[color:var(--ex-line)] bg-white/[0.05] text-white hover:border-[color:var(--ex-line-strong)] hover:bg-white/10",
                      checked && !answer && !wrong && "border-white/10 bg-white/[0.03] text-[color:var(--ex-muted)]",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <MathText>{option}</MathText>
                    </span>
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11.5px] font-extrabold",
                        answer
                          ? "border-[color:var(--ex-green)] bg-[color:var(--ex-green)] text-[#04231a]"
                          : wrong
                            ? "border-[color:var(--ex-danger)] bg-[color:var(--ex-danger)] text-white"
                            : chosen
                              ? "ex-gold border-transparent"
                              : "border-white/20 bg-white/[0.06] text-[color:var(--ex-muted)]",
                      )}
                    >
                      {answer ? <Icon name="check" size={15} /> : wrong ? <Icon name="x" size={15} /> : LETTERS[i]}
                    </span>
                  </button>
                );
              })}
            </div>
          </article>

          <div aria-live="polite" className="mt-3">
            {checked ? (
              <section
                className="animate-rise relative overflow-hidden rounded-[24px] border p-3.5 pe-3.5"
                style={
                  isCorrect
                    ? {
                        backgroundImage:
                          "linear-gradient(120deg, rgba(47,208,122,0.92) 0%, rgba(20,120,68,0.92) 60%, rgba(11,72,46,0.94) 100%)",
                        borderColor: "rgba(47,208,122,0.6)",
                      }
                    : {
                        backgroundImage:
                          "linear-gradient(120deg, rgba(140,30,44,0.85) 0%, rgba(80,14,26,0.9) 100%)",
                        borderColor: "rgba(255,85,102,0.55)",
                      }
                }
              >
                {isCorrect ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/generated/junior-boy.jpg"
                      alt=""
                      width={72}
                      height={72}
                      className="absolute -left-1 bottom-0 h-[76px] w-[76px] rounded-full object-cover opacity-90 [mask-image:radial-gradient(circle,black_55%,transparent_72%)]"
                    />
                    <BulbArt className="pointer-events-none absolute left-9 top-1 h-8 w-8" />
                  </>
                ) : (
                  <BulbArt className="pointer-events-none absolute -bottom-3 -left-2 h-20 w-20 opacity-70" />
                )}
                <div className="relative ps-14">
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(4,28,20,0.28)] px-2 py-0.5 text-[11px] font-extrabold text-white">
                    <Icon name={isCorrect ? "check-circle" : "lightbulb"} size={13} />
                    {isCorrect ? "إجابة عبقريّة وسريعة!" : hearts > 0 ? "ليست صحيحة، انظر التلميح" : "انتهت القلوب"}
                  </p>
                  <p className="mt-1.5 text-[12.5px] font-bold leading-6 text-white">{question.hint}</p>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[color:var(--ex-line)] bg-[rgba(6,39,48,0.92)] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto max-w-[560px]">
          {checked ? (
            <button
              type="button"
              onClick={next}
              className="ex-gold flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-full text-[13.5px] font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
            >
              {idx >= total - 1 || (!isCorrect && hearts <= 0) ? "عرض النتيجة" : "السؤال التالي (+20 XP)"}
              <span aria-hidden>🚀</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={check}
              disabled={selected === null}
              className="ex-gold flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-full text-[13.5px] font-extrabold transition disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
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
