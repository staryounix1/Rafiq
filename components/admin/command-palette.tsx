"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { supabase } from "@/lib/supabase";
import { flatNav } from "./nav";

type LessonHit = { id: string; title: string; status: string };

type Result = { key: string; href: string; label: string; hint?: string; icon: string };

const statusLabel: Record<string, string> = {
  published: "منشور",
  draft: "مسودة",
  hidden: "مخفي",
  in_review: "قيد المراجعة",
  approved: "معتمد",
  archived: "مؤرشف",
};

export function AdminCommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [lessons, setLessons] = useState<LessonHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setLessons([]);
    setCursor(0);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (term.length < 2) {
      setLessons([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("lessons")
        .select("id,title,status")
        .ilike("title", `%${term}%`)
        .order("updated_at", { ascending: false })
        .limit(5);
      if (cancelled) return;
      setLessons((data ?? []) as LessonHit[]);
      setSearching(false);
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, open]);

  const results = useMemo<Result[]>(() => {
    const term = query.trim().toLowerCase();
    const navHits = flatNav
      .filter((item) => term.length === 0 || item.label.toLowerCase().includes(term) || item.href.includes(term))
      .slice(0, term.length === 0 ? 7 : 8)
      .map((item) => ({ key: item.href, href: item.href, label: item.label, hint: item.group, icon: item.icon }));
    const lessonHits = lessons.map((l) => ({
      key: `lesson-${l.id}`,
      href: `/admin/lessons/edit?id=${l.id}`,
      label: l.title,
      hint: statusLabel[l.status] ?? l.status,
      icon: "book-open",
    }));
    return [...navHits, ...lessonHits];
  }, [query, lessons]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setCursor((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setCursor((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length));
      }
      if (event.key === "Enter") {
        const target = results[cursor];
        if (target) {
          event.preventDefault();
          onClose();
          router.push(target.href);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, results, cursor, onClose, router]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-[10vh]" role="presentation">
      <button type="button" aria-label="إغلاق البحث" className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="بحث شامل في المنصة"
        className="exec-card relative w-full max-w-xl overflow-hidden !rounded-2xl"
        dir="rtl"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <Icon name="search" className="h-5 w-5 text-exec-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث في المنصة: أقسام، دروس، إعدادات…"
            aria-label="عبارة البحث"
            className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-exec-text placeholder:text-exec-dim focus:outline-none"
          />
          <kbd className="hidden rounded border border-white/15 px-1.5 py-0.5 text-[10px] font-bold text-exec-muted sm:block">ESC</kbd>
        </div>

        <ul className="max-h-[52vh] overflow-y-auto p-2" role="listbox" aria-label="نتائج البحث">
          {results.length === 0 ? (
            <li className="px-3 py-8 text-center text-[13px] text-exec-muted">
              {searching ? "جارٍ البحث في قاعدة البيانات…" : "لا نتائج مطابقة. جرّب اسم درس أو قسم."}
            </li>
          ) : (
            results.map((item, index) => (
              <li key={item.key}>
                <button
                  type="button"
                  role="option"
                  aria-selected={index === cursor}
                  onMouseEnter={() => setCursor(index)}
                  onClick={() => {
                    onClose();
                    router.push(item.href);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-right transition ${
                    index === cursor ? "bg-exec-accent/15 text-white" : "text-exec-text hover:bg-white/5"
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-exec-accent">
                    <Icon name={item.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold">{item.label}</span>
                    {item.hint ? <span className="block truncate text-[11px] text-exec-muted">{item.hint}</span> : null}
                  </span>
                  <Icon name="chevron-left" className="h-4 w-4 shrink-0 text-exec-dim" />
                </button>
              </li>
            ))
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[11px] text-exec-dim">
          <span>{searching ? "جارٍ البحث…" : `${results.length} نتيجة`}</span>
          <span className="flex items-center gap-3">
            <span>↑↓ التنقل</span>
            <span>Enter للفتح</span>
          </span>
        </div>
      </div>
    </div>
  );
}
