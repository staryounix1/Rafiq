"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import type { Quiz } from "@/lib/data";

// Quiz for the «البراعم» theme: one big question at a time, stars instead of
// hearts, and a cheerful result card. Grades 4–6 use the Explorer quiz.
export function JuniorQuiz({ quiz, back }: { quiz: Quiz; back: string }) {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [done, setDone] = useState(false);

  const total = quiz.questions.length;
  const score = useMemo(
    () => answers.reduce((acc, answer, i) => acc + (answer === quiz.questions[i].answer ? 1 : 0), 0),
    [answers, quiz],
  );
  const q = quiz.questions[idx];
  const pct = Math.round((answers.filter((a) => a !== undefined).length / total) * 100);
  const percent = total ? Math.round((score / total) * 100) : 0;
  const stars = percent >= 90 ? 3 : percent >= 60 ? 2 : percent >= 30 ? 1 : 0;

  const restart = () => {
    setIdx(0);
    setSelected(null);
    setChecked(false);
    setAnswers([]);
    setDone(false);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#FFF7EE]">
      <header className="rounded-b-[30px] bg-gradient-to-b from-[#F37B52] to-[#F7AC85] px-5 pb-5 pt-5 text-[#3F1D0F]">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={back}
            aria-label="إغلاق"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/85 text-[#A9502A]"
          >
            <Icon name="x" size={18} />
          </Link>
          <span className="min-w-0 flex-1 truncate text-center font-display text-[13px] font-bold">
            {quiz.title}
          </span>
          <span className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-bold text-[#4A3728]">
            <Icon name="star" size={15} className="text-[#F7B733]" />
            {score}
          </span>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <span className="h-3 flex-1 overflow-hidden rounded-full bg-white/45">
            <span
              className="block h-full rounded-full bg-white transition-all"
              style={{ width: `${done ? 100 : pct}%` }}
            />
          </span>
          <span className="text-[11px] font-bold text-[#3F1D0F]">
            <bdi dir="ltr" className="inline-block">
              {Math.min(idx + 1, total)}/{total}
            </bdi>
          </span>
        </div>
      </header>

      {done ? (
        <main className="flex flex-1 flex-col px-5 pb-8 pt-6">
          <section className="rounded-[26px] border border-[#F3E2CF] bg-white p-6 text-center shadow-sm">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#FCF3E4] text-[#D98A2B]">
              <Icon name={percent >= 60 ? "trophy" : "star"} size={38} />
            </span>
            <h1 className="mt-3 font-display text-[24px] font-bold text-[#3A2A1F]">
              {percent >= 60 ? "أحسنت يا بطل!" : "محاولة جيدة!"}
            </h1>
            <p className="mt-1 text-[12px] text-[#7B6A5A]">
              أجبت بشكل صحيح على {score} من {total} أسئلة
            </p>
            <div className="mt-4 inline-flex items-baseline gap-1 rounded-full bg-[#E4F4EA] px-4 py-2">
              <span className="font-display text-[30px] font-bold text-[#1F7A4A]">{percent}</span>
              <span className="text-[12px] font-bold text-[#1F7A4A]/70">%</span>
            </div>
            <div className="mt-4 flex justify-center gap-1.5" aria-label={`${stars} من 3 نجوم`}>
              {Array.from({ length: 3 }).map((_, i) => (
                <Icon
                  key={i}
                  name="star"
                  size={30}
                  className={i < stars ? "text-[#F7B733]" : "text-[#E7DED2]"}
                />
              ))}
            </div>
          </section>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={restart}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#23814F] text-[14px] font-bold text-white shadow-md"
            >
              <Icon name="refresh" size={16} />
              أعد المحاولة
            </button>
            <Link
              href={back}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-[#F3D5CE] bg-white text-[13px] font-bold text-[#6B5747]"
            >
              العودة إلى الدروس
            </Link>
          </div>
        </main>
      ) : (
        <main className="flex flex-1 flex-col px-5 pb-6 pt-5">
          <h1 className="mt-1 font-display text-[21px] font-bold leading-[1.7] text-[#3A2A1F]">
            {q.question}
          </h1>

          <div className="mt-4 space-y-2.5">
            {q.options.map((option, i) => {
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
                    setAnswers((prev) => {
                      const next = [...prev];
                      next[idx] = i;
                      return next;
                    });
                  }}
                  className={`flex min-h-[58px] w-full items-center gap-3 rounded-[20px] border-2 px-4 py-3 text-right transition ${
                    correct
                      ? "border-[#2F9E63] bg-[#E4F4EA]"
                      : wrong
                        ? "border-[#D9776B] bg-[#FCEBE8]"
                        : "border-[#F3E2CF] bg-white"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl font-display text-[14px] font-bold ${
                      correct
                        ? "bg-[#2F9E63] text-white"
                        : wrong
                          ? "bg-[#D9776B] text-white"
                          : "bg-[#FBE7D6] text-[#8F4620]"
                    }`}
                  >
                    {correct ? (
                      <Icon name="check" size={16} />
                    ) : wrong ? (
                      <Icon name="x" size={16} />
                    ) : (
                      ["أ", "ب", "ج", "د"][i]
                    )}
                  </span>
                  <span className="flex-1 font-display text-[17px] font-medium text-[#3A2A1F]" dir="rtl">
                    {option}
                  </span>
                </button>
              );
            })}
          </div>

          {checked ? (
            <div
              className={`mt-4 rounded-[20px] p-3.5 ${
                selected === q.answer ? "bg-[#E4F4EA]" : "bg-[#FCEBE8]"
              }`}
            >
              <p
                className={`flex items-center gap-1.5 text-[12px] font-bold ${
                  selected === q.answer ? "text-[#1F7A4A]" : "text-[#C4453B]"
                }`}
              >
                <Icon name={selected === q.answer ? "check-circle" : "lightbulb"} size={15} />
                {selected === q.answer ? "إجابة صحيحة، أحسنت!" : "ليست هذه الإجابة"}
              </p>
              <p className="mt-1 text-[11.5px] leading-6 text-[#71604E]">{q.hint}</p>
            </div>
          ) : null}

          <div className="mt-auto pt-5">
            <button
              type="button"
              disabled={!checked}
              onClick={() => {
                if (!checked) return;
                if (idx === total - 1) {
                  setDone(true);
                  return;
                }
                setIdx((i) => i + 1);
                setSelected(null);
                setChecked(false);
              }}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#23814F] text-[14px] font-bold text-white shadow-md transition disabled:bg-[#DCE6DE] disabled:text-[#4F5F55] disabled:shadow-none"
            >
              {idx === total - 1 ? "عرض النتيجة" : "السؤال التالي"}
              <Icon name="arrow-left" size={16} />
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
