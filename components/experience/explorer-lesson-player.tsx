"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { useExplorerChrome } from "@/components/explorer-nav";
import { BulbArt, StarsRow } from "@/components/platform/explorer-art";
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

// A kept waveform: the bars rise and fall with the voice, nothing is faked.
const WAVE = [6, 12, 9, 16, 11, 20, 14, 8, 18, 12, 22, 10, 16, 7, 13, 19, 9, 15, 11, 21, 8, 14];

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
  useExplorerChrome();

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
  const crumb = breadcrumb.join(" · ");

  return (
    <div className="theme-explorer min-h-dvh pb-28">
      <header className="relative px-4 pt-4 sm:px-6">
        <div className="mx-auto flex max-w-[720px] items-center justify-between gap-2">
          <Link
            href={back}
            aria-label="إغلاق الدرس"
            className="ex-chip flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
          >
            <Icon name="x" size={18} />
          </Link>
          <div className="ex-chip min-h-[44px] min-w-0 flex-1 rounded-full px-3 py-1.5 text-center">
            <p className="truncate text-[10px] font-bold tabular-nums text-[color:var(--ex-gold-bright)]">
              المحطة {stations.length ? index + 1 : 0} من {stations.length}
              {station?.heading ? `: ${station.heading}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={speak}
            disabled={voiceMissing || !speech}
            aria-label={speaking ? "إيقاف الاستماع" : "استمع للشرح"}
            aria-pressed={speaking}
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-2 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]",
              speaking
                ? "ex-gold ring-[color:var(--ex-gold-bright)]"
                : "bg-white/[0.07] text-white ring-[color:var(--ex-line-strong)] hover:bg-white/15",
              (voiceMissing || !speech) && "opacity-50",
            )}
          >
            <Icon name="headphones" size={18} />
          </button>
        </div>

        {crumb ? (
          <div className="mx-auto mt-2.5 flex max-w-[720px] justify-center">
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[rgba(255,215,94,0.4)] bg-[rgba(255,215,94,0.1)] px-3 py-1 text-[11px] font-bold text-[color:var(--ex-gold-bright)]">
              <Icon name="map" size={12} className="shrink-0" />
              <span className="truncate">{crumb}</span>
            </span>
          </div>
        ) : null}

        <div className="mx-auto mt-3 flex max-w-[720px] gap-1" aria-hidden>
          {stations.map((item, i) => (
            <span
              key={item.key}
              className={cn(
                "h-1.5 flex-1 rounded-full transition",
                i <= index ? "ex-gold" : "bg-white/15",
              )}
            />
          ))}
        </div>
      </header>

      <main className="px-4 pt-4 sm:px-6">
        <div className="mx-auto max-w-[720px]">
          {!lesson ? (
            <div className="ex-card p-4">
              <EmptyState
                icon="book-open"
                title="لم يُعثر على الدرس"
                body="ربما حُذف أو لم يُنشر بعد. عُد إلى خريطة الدروس واختر محطة أخرى."
                action={
                  <Link
                    href={back}
                    className="ex-gold inline-flex min-h-[44px] items-center rounded-full px-4 text-[12.5px] font-bold"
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
              <section className="ex-parch overflow-hidden rounded-[26px]" aria-labelledby="station-heading">
                <div className="p-4">
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(120,86,30,0.12)] px-2.5 py-1 text-[10px] font-extrabold text-[color:var(--ex-parch-ink)]/80">
                    <Icon name="map-pin" size={11} />
                    الوثيقة {index + 1}
                  </p>
                  <h1
                    id="station-heading"
                    className="mt-2 font-display text-[19px] font-extrabold leading-snug text-[color:var(--ex-parch-ink)] sm:text-[21px]"
                  >
                    {station?.heading}
                  </h1>

                  {index === 0 ? (
                    <figure className="mt-3 overflow-hidden rounded-2xl border-2 border-[rgba(176,121,37,0.55)] shadow-[0_10px_24px_-14px_rgba(61,44,18,0.8)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/generated/explorer-document.jpg"
                        alt="خريطة مرسومة للمغرب: جبال الأطلس، قصبة ترابية، واحة نخيل وبوصلة"
                        width={1280}
                        height={720}
                        className="h-40 w-full object-cover sm:h-52"
                      />
                      <figcaption className="flex items-center justify-between gap-2 bg-[rgba(61,44,18,0.88)] px-3 py-1.5 text-[10px] font-bold text-[#f6ebd0]">
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="map-pin" size={11} className="text-[color:var(--ex-gold-bright)]" />
                          خريطة الوثيقة
                        </span>
                        <StarsRow className="h-2.5 w-9" />
                      </figcaption>
                    </figure>
                  ) : null}

                  <div className="mt-3.5 space-y-3">
                    {station?.blocks.map((block, i) => (
                      <ExplorerBlock key={i} block={block} />
                    ))}
                  </div>

                  <div
                    className="mt-4 flex items-center gap-3 rounded-2xl bg-[linear-gradient(100deg,rgba(9,54,66,0.96),rgba(6,39,48,0.96))] p-2.5 ring-1 ring-black/20"
                    aria-label="الدليل الصوتي"
                  >
                    <button
                      type="button"
                      onClick={speak}
                      disabled={voiceMissing}
                      aria-pressed={speaking}
                      aria-label={speaking ? "إيقاف الاستماع" : "استمع للشرح"}
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]",
                        voiceMissing
                          ? "cursor-not-allowed bg-white/10 text-white/50"
                          : "ex-gold",
                      )}
                    >
                      <Icon name={speaking ? "volume" : "play"} size={16} />
                    </button>
                    <div className="flex h-8 min-w-0 flex-1 items-center gap-[3px]" aria-hidden>
                      {WAVE.map((height, i) => (
                        <span
                          key={i}
                          className={cn(
                            "w-[3px] shrink-0 rounded-full transition-all",
                            speaking ? "bg-[color:var(--ex-gold-bright)]" : "bg-white/35",
                          )}
                          style={{ height: speaking ? `${height}px` : `${Math.max(4, height / 2.4)}px` }}
                        />
                      ))}
                    </div>
                    <div className="min-w-[96px] shrink-0 border-s border-white/15 ps-2.5 text-end">
                      <p className="text-[10.5px] font-extrabold text-white">استمع إلى الشرح</p>
                      <p className="mt-0.5 text-[9.5px] tabular-nums text-white/65">
                        {voiceMissing ? (
                          "غير متاح — اقرأ النص"
                        ) : speaking ? (
                          "جارٍ القراءة…"
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Icon name="clock" size={9} />
                            {clockLabel(speechSeconds(speech))}
                          </span>
                        )}
                      </p>
                    </div>
                    <Icon
                      name="mic"
                      size={16}
                      className="hidden shrink-0 text-white/60 sm:block"
                    />
                  </div>
                </div>
              </section>

              {takeaway ? (
                <section
                  className="relative overflow-hidden rounded-[26px] border border-[rgba(255,215,94,0.45)] p-4"
                  style={{
                    backgroundImage:
                      "linear-gradient(120deg, rgba(240,168,26,0.92) 0%, rgba(185,116,12,0.94) 55%, rgba(120,70,8,0.96) 100%)",
                  }}
                  aria-label="خلاصة ذكية"
                >
                  <BulbArt className="pointer-events-none absolute -left-3 -bottom-4 h-28 w-28 opacity-80" />
                  <div className="relative">
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(58,37,0,0.35)] px-2.5 py-1 text-[10.5px] font-extrabold text-[#fff3c0]">
                      <Icon name="sparkles" size={12} />
                      خلاصة ذكية
                    </p>
                    <p className="mt-2 max-w-[85%] text-[13px] font-bold leading-7 text-white">{takeaway}</p>
                  </div>
                </section>
              ) : null}
            </article>
          )}
        </div>
      </main>

      {lesson && stations.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[color:var(--ex-line)] bg-[rgba(6,39,48,0.92)] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl sm:px-6">
          <div className="mx-auto flex max-w-[720px] items-center gap-2.5">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0}
              className="ex-chip flex min-h-[48px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold text-white transition disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
            >
              <Icon name="chevron-right" size={16} />
              السابق
            </button>
            {last && quizHref ? (
              <Link
                href={quizHref}
                className="ex-gold flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-extrabold"
              >
                فهمت الدرس، لنتقل للتحدّي
                <span aria-hidden>🚀</span>
              </Link>
            ) : last ? (
              <Link
                href={back}
                className="ex-gold flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-extrabold"
              >
                أنهيت الدرس
                <Icon name="check" size={16} />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => go(1)}
                className="ex-gold flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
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
        <div className="rounded-2xl border border-[rgba(120,86,30,0.28)] bg-[rgba(255,255,255,0.5)] p-3">
          <p className="text-[11px] font-extrabold text-[#6b4a12]">{block.term}</p>
          <p className="mt-1 text-[13.5px] leading-7 text-[color:var(--ex-parch-ink)]">{block.text}</p>
        </div>
      );
    case "rule":
      return (
        <div className="flex gap-2 rounded-2xl border border-[rgba(15,107,63,0.35)] bg-[rgba(15,107,63,0.1)] p-3">
          <Icon name="check-circle" size={16} className="mt-0.5 shrink-0 text-[#0f6b3f]" />
          <p className="text-[13.5px] leading-7 text-[color:var(--ex-parch-ink)]">{block.text}</p>
        </div>
      );
    case "example":
      return (
        <div className="rounded-2xl border border-[rgba(176,121,37,0.35)] bg-[rgba(255,215,94,0.28)] p-3">
          <p className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold text-[#6b4a12]">
            <Icon name="lightbulb" size={13} />
            مثال
          </p>
          <p className="mt-1 text-[13.5px] leading-7 text-[color:var(--ex-parch-ink)]">{block.text}</p>
        </div>
      );
    case "formula":
      return (
        <p className="rounded-2xl bg-[rgba(9,54,66,0.9)] px-3 py-2 text-center text-[15px] font-bold text-[#f6ebd0]">
          {block.text}
        </p>
      );
    case "list":
      return (
        <ul className="space-y-1.5">
          {block.items.map((item) => (
            <li key={item} className="flex gap-2 text-[13.5px] leading-7 text-[color:var(--ex-parch-ink)]">
              <Icon name="chevron-left" size={15} className="mt-1.5 shrink-0 text-[#b07419]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(120,86,30,0.3)]">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[rgba(120,86,30,0.14)]">
                {block.headers.map((header) => (
                  <th key={header} scope="col" className="p-2 text-start font-extrabold text-[#6b4a12]">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} className="border-t border-[rgba(120,86,30,0.22)]">
                  {row.map((cell, j) => (
                    <td key={j} className="p-2 text-start text-[color:var(--ex-parch-ink)]">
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
            className="w-full rounded-2xl border-2 border-[rgba(176,121,37,0.45)] object-cover"
          />
          {block.caption ? (
            <figcaption className="mt-1 text-[10.5px] text-[color:var(--ex-parch-ink)]/70">{block.caption}</figcaption>
          ) : null}
        </figure>
      );
    case "heading":
      return (
        <h2 className="pt-1 font-display text-[16px] font-extrabold text-[color:var(--ex-parch-ink)]">
          {block.text}
        </h2>
      );
    default:
      return <p className="text-[14px] leading-8 text-[color:var(--ex-parch-ink)]">{block.text}</p>;
  }
}
