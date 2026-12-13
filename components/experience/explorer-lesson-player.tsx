"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { cn, EmptyState } from "@/components/ui";
import type { LessonBlock, LessonRecord } from "@/lib/content/types";

// The Explorer station: one heading becomes one document station, with an
// audio guide that reads it aloud and a takeaway built from the lesson's own
// objectives. Nothing here is invented: the body, the image and the takeaway
// all come from the lesson record.

export type ExplorerStation = {
  key: string;
  heading: string;
  blocks: LessonBlock[];
};

export function explorerStations(lesson: LessonRecord | null): ExplorerStation[] {
  if (!lesson) return [];
  const stations: ExplorerStation[] = [];
  let current: ExplorerStation | null = null;
  for (const block of lesson.content ?? []) {
    if (block.type === "heading") {
      current = { key: `s${stations.length}`, heading: block.text, blocks: [] };
      stations.push(current);
      continue;
    }
    if (!current) {
      current = { key: "s0", heading: "مدخل الدرس", blocks: [] };
      stations.push(current);
    }
    current.blocks.push(block);
  }
  return stations;
}

function blockText(block: LessonBlock): string {
  switch (block.type) {
    case "heading":
      return block.text;
    case "text":
    case "rule":
    case "example":
    case "formula":
      return block.text;
    case "definition":
      return `${block.term}: ${block.text}`;
    case "list":
      return block.items.join("، ");
    case "table":
      return [block.headers.join(" | "), ...block.rows.map((row) => row.join(" | "))].join(". ");
    case "image":
      return block.caption ?? "";
  }
}

function stationSpeech(station: ExplorerStation | undefined): string {
  if (!station) return "";
  return station.blocks
    .map(blockText)
    .filter(Boolean)
    .join(". ")
    .slice(0, 3200);
}

function speechSeconds(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(5, Math.round((words / 2.4) * 1.15));
}

function clockLabel(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ExplorerLessonPlayer({
  lesson,
  breadcrumb = [],
  back = "/student/lessons",
  quizHref,
}: {
  lesson: LessonRecord | null;
  breadcrumb?: string[];
  back?: string;
  quizHref?: string;
}) {
  const stations = useMemo(() => explorerStations(lesson), [lesson]);
  const [index, setIndex] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [voiceMissing, setVoiceMissing] = useState(false);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);

  const station = stations[index];
  const last = index >= stations.length - 1;
  const speech = stationSpeech(station);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  useEffect(() => stopSpeaking, [stopSpeaking]);

  const go = useCallback(
    (delta: number) => {
      stopSpeaking();
      setIndex((value) => Math.min(stations.length - 1, Math.max(0, value + delta)));
    },
    [stations.length, stopSpeaking],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") go(1);
      if (event.key === "ArrowRight") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const speak = () => {
    if (!speech) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !window.SpeechSynthesisUtterance) {
      setVoiceMissing(true);
      return;
    }
    if (speaking) {
      stopSpeaking();
      return;
    }
    window.speechSynthesis.cancel();
    const next = new SpeechSynthesisUtterance(speech);
    next.lang = "ar-SA";
    next.rate = 0.95;
    next.onend = () => setSpeaking(false);
    next.onerror = () => setSpeaking(false);
    utterance.current = next;
    setSpeaking(true);
    window.speechSynthesis.speak(next);
  };

  const takeaway = lesson?.objectives?.[Math.min(index, (lesson.objectives?.length ?? 1) - 1)] ?? null;

  return (
    <div className="theme-explorer min-h-dvh">
      <header className="ex-gradient relative overflow-hidden rounded-b-[28px] px-4 pb-4 pt-4 text-white sm:px-6">
        <svg
          aria-hidden
          viewBox="0 0 340 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
        >
          <g fill="none" stroke="white" strokeWidth="1.3">
            <path d="M-10 92C50 70 84 108 130 88S212 44 268 66 320 92 350 74" />
            <path d="M-10 112C56 92 92 128 138 108S216 66 272 86 322 112 350 96" />
          </g>
        </svg>
        <div className="relative flex items-center justify-between gap-3">
          <Link
            href={back}
            aria-label="إغلاق الدرس"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 transition hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Icon name="x" size={18} />
          </Link>
          <div className="min-w-0 text-center">
            <p className="text-[10px] font-bold tracking-[0.14em] text-white/70">رحلة الاستكشاف</p>
            <p className="mt-0.5 truncate font-display text-[15px] font-bold">{lesson?.title ?? "درس"}</p>
          </div>
          <span className="flex h-10 min-w-[68px] items-center justify-center rounded-full bg-white/15 px-2 text-[11px] font-bold tabular-nums ring-1 ring-white/25">
            {stations.length ? index + 1 : 0} / {stations.length}
          </span>
        </div>
        {breadcrumb.length ? (
          <p className="relative mt-3 flex flex-wrap items-center justify-center gap-1.5 text-[10.5px] font-bold text-white/80">
            {breadcrumb.map((part) => (
              <span key={part} className="rounded-full bg-white/12 px-2 py-0.5 ring-1 ring-white/15">
                {part}
              </span>
            ))}
          </p>
        ) : null}
        <div className="relative mt-3 flex gap-1" aria-hidden>
          {stations.map((item, i) => (
            <span
              key={item.key}
              className={cn(
                "h-1.5 flex-1 rounded-full transition",
                i <= index ? "bg-[#F7C948]" : "bg-white/25",
              )}
            />
          ))}
        </div>
      </header>

      <main className="px-4 pb-32 pt-4 sm:px-6">
        {!lesson ? (
          <div className="ex-card p-4">
            <EmptyState
              icon="book-open"
              title="لم يُعثر على الدرس"
              body="ربما حُذف أو لم يُنشر بعد. عُد إلى خريطة الدروس واختر محطة أخرى."
              action={
                <Link
                  href={back}
                  className="ex-gradient inline-flex min-h-[44px] items-center rounded-full px-4 text-[12.5px] font-bold text-white"
                >
                  خريطة الدروس
                </Link>
              }
            />
          </div>
        ) : stations.length === 0 ? (
          <div className="ex-card p-4">
            <EmptyState
              icon="file"
              title="لا يوجد محتوى بعد"
              body="هذا الدرس منشور بدون محتوى للقراءة. سيضيفه معلمك قريبًا."
            />
          </div>
        ) : (
          <article key={station?.key} className="animate-rise space-y-4">
            <section className="ex-card overflow-hidden" aria-labelledby="station-heading">
              {index === 0 ? (
                <figure className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/generated/explorer-document.jpg"
                    alt="خريطة مرسومة للمغرب: جبال الأطلس، قصبة ترابية، واحة نخيل وبوصلة"
                    width={1280}
                    height={720}
                    className="h-40 w-full object-cover sm:h-52"
                  />
                  <figcaption className="absolute bottom-2 start-2 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-[color:var(--ex-brand)]">
                    <Icon name="compass" size={12} />
                    لوحة المحطة
                  </figcaption>
                </figure>
              ) : null}
              <div className="p-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[color:var(--ex-brand-soft)] px-2.5 py-1 text-[10px] font-bold text-[color:var(--ex-brand)]">
                  <Icon name="map-pin" size={12} />
                  المحطة {index + 1}
                </span>
                <h1
                  id="station-heading"
                  className="mt-2 font-display text-[20px] font-bold leading-snug text-[color:var(--ex-ink)]"
                >
                  {station?.heading}
                </h1>
                <div className="mt-3 space-y-3">
                  {station?.blocks.map((block, i) => (
                    <ExplorerBlock key={i} block={block} />
                  ))}
                </div>
              </div>
            </section>

            <section className="ex-card flex items-center gap-3 p-3" aria-label="الدليل الصوتي">
              <button
                type="button"
                onClick={speak}
                disabled={voiceMissing}
                aria-pressed={speaking}
                className={cn(
                  "flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[12px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]",
                  voiceMissing
                    ? "cursor-not-allowed bg-[color:var(--ex-surface)] text-[color:var(--ex-outline)]"
                    : "ex-gradient text-white",
                )}
              >
                <Icon name={speaking ? "volume" : "play"} size={16} />
                {speaking ? "إيقاف الاستماع" : "استمع للشرح"}
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-[color:var(--ex-ink)]">الدليل الصوتي</p>
                <p className="mt-0.5 truncate text-[10.5px] text-[color:var(--ex-muted)]">
                  {voiceMissing
                    ? "غير متاح على هذا الجهاز — اقرأ النص."
                    : speaking
                      ? "جارٍ القراءة بصوت واضح…"
                      : `مدة الاستماع ${clockLabel(speechSeconds(speech))}`}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--ex-brand-soft)] text-[color:var(--ex-brand)]">
                <Icon name="headphones" size={17} />
              </span>
            </section>

            {takeaway ? (
              <section
                className="rounded-[var(--ex-radius)] border p-3.5"
                style={{ background: "var(--ex-gold-soft)", borderColor: "rgba(245,158,11,0.45)" }}
                aria-label="خلاصة سريعة"
              >
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[color:var(--ex-gold-ink)]">
                  <Icon name="sparkles" size={14} />
                  خلاصة سريعة
                </p>
                <p className="mt-1.5 text-[13px] leading-7 text-[color:var(--ex-gold-ink)]">{takeaway}</p>
              </section>
            ) : null}
          </article>
        )}
      </main>

      {lesson && stations.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[color:var(--ex-line)] bg-white/95 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur sm:px-6">
          <div className="mx-auto flex max-w-[720px] items-center gap-2.5">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0}
              className="flex min-h-[46px] items-center gap-1.5 rounded-full border border-[color:var(--ex-line)] px-4 text-[12.5px] font-bold text-[color:var(--ex-ink)] transition disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]"
            >
              <Icon name="chevron-right" size={16} />
              السابق
            </button>
            {last && quizHref ? (
              <Link
                href={quizHref}
                className="ex-gradient flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-bold text-white shadow-[var(--ex-shadow)]"
              >
                فهمت الدرس، لأتحدّى
                <Icon name="target" size={16} />
              </Link>
            ) : last ? (
              <Link
                href={back}
                className="ex-gradient flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-bold text-white shadow-[var(--ex-shadow)]"
              >
                أنهيت الدرس
                <Icon name="check" size={16} />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => go(1)}
                className="ex-gradient flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-bold text-white shadow-[var(--ex-shadow)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]"
              >
                المحطة التالية
                <Icon name="chevron-left" size={16} />
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ExplorerBlock({ block }: { block: LessonBlock }) {
  switch (block.type) {
    case "definition":
      return (
        <div className="rounded-2xl border border-[color:var(--ex-brand-tint,var(--ex-line))] bg-[color:var(--ex-brand-soft)] p-3">
          <p className="text-[11.5px] font-bold text-[color:var(--ex-brand)]">{block.term}</p>
          <p className="mt-1 text-[13.5px] leading-7 text-[color:var(--ex-ink)]">{block.text}</p>
        </div>
      );
    case "rule":
      return (
        <div className="flex gap-2 rounded-2xl border border-[color:var(--ex-line)] bg-[color:var(--ex-surface)] p-3">
          <Icon name="check-circle" size={16} className="mt-0.5 shrink-0 text-[color:var(--ex-green)]" />
          <p className="text-[13.5px] leading-7 text-[color:var(--ex-ink)]">{block.text}</p>
        </div>
      );
    case "example":
      return (
        <div className="rounded-2xl p-3" style={{ background: "var(--ex-gold-soft)" }}>
          <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-[color:var(--ex-gold-ink)]">
            <Icon name="lightbulb" size={13} />
            مثال
          </p>
          <p className="mt-1 text-[13.5px] leading-7 text-[color:var(--ex-gold-ink)]">{block.text}</p>
        </div>
      );
    case "formula":
      return (
        <p className="rounded-2xl bg-[color:var(--ex-surface)] px-3 py-2 text-center text-[15px] font-bold text-[color:var(--ex-brand)]">
          {block.text}
        </p>
      );
    case "list":
      return (
        <ul className="space-y-1.5">
          {block.items.map((item) => (
            <li key={item} className="flex gap-2 text-[13.5px] leading-7 text-[color:var(--ex-ink)]">
              <Icon name="chevron-left" size={15} className="mt-1.5 shrink-0 text-[color:var(--ex-brand-2)]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="overflow-x-auto rounded-2xl border border-[color:var(--ex-line)]">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[color:var(--ex-surface)]">
                {block.headers.map((header) => (
                  <th key={header} scope="col" className="p-2 text-start font-bold text-[color:var(--ex-brand)]">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} className="border-t border-[color:var(--ex-line)]">
                  {row.map((cell, j) => (
                    <td key={j} className="p-2 text-start text-[color:var(--ex-ink)]">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "image":
      return (
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={block.url}
            alt={block.caption ?? ""}
            className="w-full rounded-2xl border border-[color:var(--ex-line)] object-cover"
          />
          {block.caption ? (
            <figcaption className="mt-1 text-[10.5px] text-[color:var(--ex-muted)]">{block.caption}</figcaption>
          ) : null}
        </figure>
      );
    case "heading":
      return (
        <h2 className="pt-1 font-display text-[16px] font-bold text-[color:var(--ex-ink)]">{block.text}</h2>
      );
    default:
      return <p className="text-[14px] leading-8 text-[color:var(--ex-ink)]">{block.text}</p>;
  }
}
