"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export type ChildOverview = {
  id: string;
  full_name: string;
  status: string;
  points: number;
  level_name: string | null;
  login_alias: string | null;
  has_login: boolean;
  lessons_total: number;
  lessons_started: number;
  lessons_completed: number;
  avg_score: number;
  week_minutes: number;
  last_activity_at: string | null;
};

export type ChildSubject = {
  subject_id: string;
  subject_name: string;
  icon: string;
  tone: string;
  lessons_total: number;
  lessons_completed: number;
  avg_score: number;
};

export type ChildActivity = {
  lesson_id: string;
  lesson_title: string;
  subject_name: string | null;
  icon: string | null;
  tone: string | null;
  duration: number;
  score: number;
  max_score: number;
  passed: boolean;
  attempts: number;
  stage: string;
  updated_at: string;
};

export type DataState = "loading" | "ready" | "empty" | "error";

export function mapParentError(message: string): string {
  if (message.includes("not_signed_in")) return "سجّل الدخول إلى حساب ولي الأمر أولاً.";
  if (message.includes("not_a_parent")) return "هذا الحساب ليس حساب ولي أمر.";
  if (message.includes("not_your_child")) return "هذا الطفل ليس ضمن أبنائك.";
  if (message.includes("parent_suspended")) return "حسابك موقوف، تواصل مع الدعم.";
  if (message.includes("JWT expired") || message.includes("invalid claim")) {
    return "انتهت صلاحية الجلسة، سجّل الدخول من جديد.";
  }
  if (message.includes("does not exist") || message.includes("schema cache")) {
    return "لم تُطبَّق ترحيلات البيانات على قاعدة البيانات بعد.";
  }
  return "تعذّر تحميل البيانات. أعد المحاولة.";
}

export function relativeTime(iso: string | null): string {
  if (!iso) return "لا يوجد نشاط بعد";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "لا يوجد نشاط بعد";
  const minutes = Math.max(1, Math.round((Date.now() - then) / 60000));
  if (minutes < 60) return `قبل ${minutes} دقيقة`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `قبل ${hours} ساعة`;
  const days = Math.round(hours / 24);
  if (days < 30) return `قبل ${days} يوم`;
  return new Date(iso).toLocaleDateString("ar", { day: "numeric", month: "long" });
}

// Session-only caches keyed by child id: the first visit to a child fetches, and
// switching back to one already seen is instant with no network call. A reload()
// drops the entry so the retry button still reaches the database.
type InsightsSnapshot = { subjects: ChildSubject[]; activity: ChildActivity[] };
const insightsCache = new Map<string, InsightsSnapshot>();
const nextLessonCache = new Map<string, ChildNextLesson | null>();

export function useParentChildren() {
  const [rows, setRows] = useState<ChildOverview[]>([]);
  const [state, setState] = useState<DataState>("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setState("error");
      setError("قاعدة البيانات غير مهيأة في هذا الإصدار.");
      return;
    }
    setState("loading");
    const { data, error: rpcError } = await supabase.rpc("parent_children_overview");
    if (rpcError) {
      setRows([]);
      setState("error");
      setError(mapParentError(rpcError.message));
      return;
    }
    const next = (data ?? []) as ChildOverview[];
    setRows(next);
    setError(null);
    setState(next.length ? "ready" : "empty");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { rows, state, error, reload: load };
}

export function useChildInsights(childId: string | null | undefined) {
  const [subjects, setSubjects] = useState<ChildSubject[]>([]);
  const [activity, setActivity] = useState<ChildActivity[]>([]);
  const [state, setState] = useState<DataState>("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (force = false) => {
    if (!supabaseConfigured) {
      setState("error");
      setError("قاعدة البيانات غير مهيأة في هذا الإصدار.");
      return;
    }
    if (!childId) {
      setState("empty");
      return;
    }
    if (!force) {
      const cached = insightsCache.get(childId);
      if (cached) {
        setSubjects(cached.subjects);
        setActivity(cached.activity);
        setError(null);
        setState(cached.subjects.length || cached.activity.length ? "ready" : "empty");
        return;
      }
    }
    setSubjects([]);
    setActivity([]);
    setState("loading");
    const [subjectsRes, activityRes] = await Promise.all([
      supabase.rpc("child_subject_progress", { p_child_id: childId }),
      supabase.rpc("child_lesson_activity", { p_child_id: childId, p_limit: 30 }),
    ]);
    if (subjectsRes.error || activityRes.error) {
      setSubjects([]);
      setActivity([]);
      setState("error");
      setError(mapParentError((subjectsRes.error ?? activityRes.error)?.message ?? ""));
      return;
    }
    const nextSubjects = (subjectsRes.data ?? []) as ChildSubject[];
    const nextActivity = (activityRes.data ?? []) as ChildActivity[];
    insightsCache.set(childId, { subjects: nextSubjects, activity: nextActivity });
    setSubjects(nextSubjects);
    setActivity(nextActivity);
    setError(null);
    setState(nextSubjects.length || nextActivity.length ? "ready" : "empty");
  }, [childId]);

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(async () => {
    if (childId) insightsCache.delete(childId);
    await load(true);
  }, [childId, load]);

  return { subjects, activity, state, error, reload };
}

export type ChildNextLesson = {
  lesson_id: string;
  lesson_title: string;
  subject_name: string;
  unit_name: string;
  duration: number;
};

export function useChildNextLesson(childId: string | null | undefined) {
  const [lesson, setLesson] = useState<ChildNextLesson | null>(null);
  const [state, setState] = useState<DataState>("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (force = false) => {
    if (!supabaseConfigured) {
      setState("error");
      setError("قاعدة البيانات غير مهيأة في هذا الإصدار.");
      return;
    }
    if (!childId) {
      setLesson(null);
      setState("empty");
      return;
    }
    if (!force && nextLessonCache.has(childId)) {
      const cached = nextLessonCache.get(childId) ?? null;
      setLesson(cached);
      setError(null);
      setState(cached ? "ready" : "empty");
      return;
    }
    setLesson(null);
    setState("loading");
    const { data, error: rpcError } = await supabase.rpc("child_next_lesson", { p_child_id: childId });
    if (rpcError) {
      setLesson(null);
      setState("error");
      setError(mapParentError(rpcError.message));
      return;
    }
    const row = ((data ?? []) as ChildNextLesson[])[0] ?? null;
    nextLessonCache.set(childId, row);
    setLesson(row);
    setError(null);
    setState(row ? "ready" : "empty");
  }, [childId]);

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(async () => {
    if (childId) nextLessonCache.delete(childId);
    await load(true);
  }, [childId, load]);

  return { lesson, state, error, reload };
}

export function DataError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-lg border border-danger-soft bg-danger-soft/40 p-4">
      <p className="text-[12.5px] leading-6 text-danger-ink">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-lg border border-danger-ink/30 px-4 text-[12.5px] font-bold text-danger-ink"
      >
        <Icon name="refresh" size={15} /> أعد المحاولة
      </button>
    </div>
  );
}


