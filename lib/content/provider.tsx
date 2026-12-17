"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { lessons as seedLessons } from "@/lib/data";
import type { ContentBundle, LessonBlock, LessonRecord } from "./types";

const CACHE_KEY = "rafiq.content.bundle.v1";
const CACHE_TTL = 1000 * 60 * 5;

type State = {
  bundle: ContentBundle;
  loading: boolean;
  offline: boolean;
  refresh: () => Promise<void>;
  lessonById: (id: string) => LessonRecord | undefined;
  lessonBySlug: (slug: string) => LessonRecord | undefined;
};

const ContentContext = createContext<State | null>(null);

function seedBundle(): ContentBundle {
  const lessons: LessonRecord[] = seedLessons.map((l, i) => ({
    id: l.id,
    unit_id: l.subjectId,
    slug: l.id,
    title: l.title,
    summary: l.unit,
    duration: l.duration,
    status: "published",
    content: l.sections.map((s) => ({ type: "heading", text: s.heading }) as LessonBlock).concat(
      l.sections.map((s) => ({ type: "text", text: s.body }) as LessonBlock),
    ),
    objectives: l.objectives,
    skills: l.keyPoints,
    sort: i,
    published_version: 1,
    published_at: null,
    updated_at: new Date(0).toISOString(),
  }));
  return { years: [], levels: [], subjects: [], units: [], lessons, fetchedAt: new Date(0).toISOString() };
}

function readCache(): ContentBundle | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ContentBundle;
    if (!parsed || !Array.isArray(parsed.lessons)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(bundle: ContentBundle) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(bundle));
  } catch {
    /* storage full or unavailable: content still renders from memory */
  }
}

export async function fetchBundle(): Promise<ContentBundle> {
  const [years, levels, subjects, units, lessons] = await Promise.all([
    supabase.from("academic_years").select("*").order("sort"),
    supabase.from("levels").select("*").order("sort"),
    supabase.from("subjects").select("*").order("sort"),
    supabase.from("units").select("*").order("sort"),
    supabase.from("published_lessons").select("*").order("sort"),
  ]);
  const error = years.error || levels.error || subjects.error || units.error || lessons.error;
  if (error) throw error;
  return {
    years: years.data ?? [],
    levels: levels.data ?? [],
    subjects: subjects.data ?? [],
    units: units.data ?? [],
    lessons: (lessons.data ?? []) as LessonRecord[],
    fetchedAt: new Date().toISOString(),
  };
}

export function ContentProvider({ children }: { children: React.ReactNode }) {
  const [bundle, setBundle] = useState<ContentBundle>(() => seedBundle());
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const started = useRef(false);

  const refresh = useCallback(async () => {
    if (!supabaseConfigured || typeof navigator === "undefined" || !navigator.onLine) {
      setOffline(true);
      setLoading(false);
      return;
    }
    try {
      const fresh = await fetchBundle();
      setBundle(fresh);
      writeCache(fresh);
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Design-check pages use seed content and must not hit the network.
    if (/-check\/?$/.test(window.location.pathname)) {
      setLoading(false);
      return;
    }

    const cached = readCache();
    if (cached) {
      setBundle(cached);
      setLoading(false);
    }
    const age = cached ? Date.now() - new Date(cached.fetchedAt).getTime() : Infinity;
    if (age > CACHE_TTL) void refresh();

    const onOnline = () => void refresh();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [refresh]);

  const value = useMemo<State>(
    () => ({
      bundle,
      loading,
      offline,
      refresh,
      lessonById: (id) => bundle.lessons.find((l) => l.id === id),
      lessonBySlug: (slug) => bundle.lessons.find((l) => l.slug === slug),
    }),
    [bundle, loading, offline, refresh],
  );

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent(): State {
  const ctx = useContext(ContentContext);
  if (!ctx) throw new Error("useContent must be used inside ContentProvider");
  return ctx;
}
