"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { cn } from "@/components/ui";

// The «البراعم» lesson player: one āyah at a time, word-by-word highlighting,
// a large Quranic typeface and two big child-sized actions.
export function JuniorLessonPlayer({
  surah,
  session,
  ayat,
  exitHref = "/student/lessons",
}: {
  surah: string;
  session: string;
  ayat: string[];
  exitHref?: string;
}) {
  const [ayahIndex, setAyahIndex] = useState(0);
  const [wordIndex, setWordIndex] = useState(0);
  const [completed, setCompleted] = useState(false);

  const words = useMemo(
    () => (ayat[ayahIndex] ?? "").split(/\s+/).filter(Boolean),
    [ayat, ayahIndex],
  );

  const speak = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(ayat[ayahIndex] ?? "");
    utterance.lang = "ar-SA";
    utterance.rate = 0.85;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [ayat, ayahIndex]);

  const ready = useCallback(() => {
    if (completed) return;
    if (wordIndex < words.length - 1) {
      setWordIndex(wordIndex + 1);
      return;
    }
    if (ayahIndex < ayat.length - 1) {
      setAyahIndex(ayahIndex + 1);
      setWordIndex(0);
      return;
    }
    setCompleted(true);
  }, [completed, wordIndex, words.length, ayahIndex, ayat.length]);

  const restart = () => {
    setAyahIndex(0);
    setWordIndex(0);
    setCompleted(false);
  };

  return (
    <div className="min-h-dvh bg-[#FFF7EE]">
      <header className="relative overflow-hidden rounded-b-[30px] bg-gradient-to-b from-[#F37B52] via-[#F2895F] to-[#F6A47D] px-4 pb-7 pt-5 text-white">
        <span aria-hidden className="pointer-events-none absolute -left-12 -top-14 h-36 w-36 rounded-full bg-white/10" />
        <span aria-hidden className="pointer-events-none absolute -right-8 top-8 h-20 w-20 rounded-full bg-white/10" />
        <span aria-hidden className="absolute left-20 top-4 text-[10px] text-white/70">✦</span>
        <div className="relative flex items-center gap-2">
          <Link
            href={exitHref}
            aria-label="إغلاق الدرس"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/25 text-white transition hover:bg-white/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Icon name="x" size={18} />
          </Link>
          <div className="flex flex-1 justify-center">
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#B4532F] shadow-sm">
              <Icon name="book-open" size={13} className="text-[#1F7A4A]" />
              <span className="truncate">{session}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={speak}
            aria-label="استمع إلى الآية"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E7448] text-white shadow-md transition hover:bg-[#288a56] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Icon name="volume" size={17} />
          </button>
        </div>
      </header>

      <main className="px-4 pb-8">
        <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden>
          {ayat.map((_, index) => (
            <span
              key={index}
              className={cn(
                "h-2.5 rounded-full transition-all",
                index === ayahIndex
                  ? "w-6 bg-[#1E7448] ring-2 ring-[#BFE8CE]"
                  : index < ayahIndex
                    ? "w-2.5 bg-[#8FCFA9]"
                    : "w-2.5 bg-[#EADFCE]",
              )}
            />
          ))}
        </div>
        <p className="mt-2 text-center text-[12px] font-bold text-[#8A6A4F]" aria-live="polite">
          {surah} · الآية {ayahIndex + 1} من {ayat.length}
        </p>

        <section
          aria-label={`الآية ${ayahIndex + 1}`}
          className="relative mt-3 rounded-[26px] border-2 border-[#F0DDB8] bg-[#FFFDF6] px-4 py-9 shadow-[inset_0_0_0_4px_#FFF7E4,0_20px_46px_-40px_rgba(160,86,46,0.65)]"
        >
          <span aria-hidden className="absolute right-2 top-2 h-5 w-5 rounded-tr-xl border-e-2 border-t-2 border-[#E7C98F]" />
          <span aria-hidden className="absolute left-2 top-2 h-5 w-5 rounded-tl-xl border-s-2 border-t-2 border-[#E7C98F]" />
          <span aria-hidden className="absolute bottom-2 right-2 h-5 w-5 rounded-br-xl border-b-2 border-e-2 border-[#E7C98F]" />
          <span aria-hidden className="absolute bottom-2 left-2 h-5 w-5 rounded-bl-xl border-b-2 border-s-2 border-[#E7C98F]" />
          <p
            dir="rtl"
            className="text-center text-[30px] leading-[2.15] text-[#2B2118] sm:text-[36px]"
            style={{ fontFamily: "var(--font-quran), 'Amiri', serif" }}
          >
            {words.map((word, index) => (
              <span
                key={`${ayahIndex}-${index}`}
                className={cn(
                  "rounded-lg px-0.5 transition-colors",
                  index === wordIndex && "bg-[#FFE7A4] text-[#5A3A0B]",
                )}
              >
                {word}{" "}
              </span>
            ))}
          </p>
        </section>

        <div className="mt-4 flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/generated/junior-boy.jpg"
            alt=""
            width={132}
            height={132}
            className="h-[132px] w-[132px] shrink-0 rounded-3xl object-cover"
          />
          <div className="relative flex-1 rounded-[22px] border border-[#F3E2CF] bg-white px-3.5 py-3 shadow-sm">
            <span aria-hidden className="absolute -right-1.5 top-6 h-3 w-3 rotate-45 border-b border-r border-[#F3E2CF] bg-white" />
            <p className="text-[12.5px] font-bold leading-6 text-[#4A3728]">
              استمع جيداً، ثم ردد معي كلمةً كلمة.
            </p>
          </div>
          <button
            type="button"
            onClick={speak}
            aria-label="تشغيل الاستماع"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#E4F4EA] text-[#1F7A4A] shadow-sm transition hover:bg-[#D5EDDD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F9E63]"
          >
            <Icon name="mic" size={24} />
          </button>
        </div>

        {completed ? (
          <section className="mt-5 rounded-[24px] border border-[#CBE9D5] bg-gradient-to-b from-[#E9F8EE] to-white p-5 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1E7448] text-white">
              <Icon name="star" size={24} />
            </span>
            <p className="mt-2 font-display text-[18px] font-bold text-[#23744A]">
              أحسنت! أتممت {surah}
            </p>
            <p className="mt-1 text-[11.5px] text-[#5C7A66]">راجعها مرة أخرى أو عد إلى دروسك.</p>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={restart}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-[#1E7448] text-[13.5px] font-bold text-white"
              >
                <Icon name="refresh" size={16} />
                أعد من البداية
              </button>
              <Link
                href={exitHref}
                className="flex min-h-[44px] items-center justify-center rounded-full border border-[#CBE9D5] bg-white text-[12.5px] font-bold text-[#23744A]"
              >
                العودة إلى دروسي
              </Link>
            </div>
          </section>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={speak}
              className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-[24px] border-2 border-[#F3E2CF] bg-[#FFFDF7] px-2 py-3 text-[#7A4B24] shadow-sm transition hover:bg-[#FFF7E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E4695E]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FDE6DC] text-[#E4695E]">
                <Icon name="refresh" size={20} />
              </span>
              <span className="text-[13px] font-bold">أعد الاستماع</span>
            </button>
            <button
              type="button"
              onClick={ready}
              style={{ backgroundColor: "#1E7448" }}
              className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-[24px] px-2 py-3 shadow-md transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F9E63]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white">
                <Icon name="mic" size={20} />
              </span>
              <span className="text-[13px] font-bold text-white">أنا مستعد للترديد</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
