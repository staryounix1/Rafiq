"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DashboardError,
  DashboardSkeleton,
  DashboardView,
  dailyBuckets,
  relativeTime,
  topBars,
  type AuditEntry,
  type Clock,
  type RecentLesson,
  type Snapshot,
} from "@/components/admin/dashboard-view";
import { useAdmin } from "@/lib/admin/auth";
import { supabase } from "@/lib/supabase";

type LessonRow = { id: string; title: string; status: string; unit_id: string | null; updated_at: string };
type SubjectRow = { id: string; name: string; icon: string; tone: string; level_id: string | null };
type UnitRow = { id: string; subject_id: string | null; active: boolean };
type LevelRow = { id: string; name: string };
type LoginRow = { success: boolean; created_at: string };
type AuditRow = {
  id: number;
  actor_email: string | null;
  action: string;
  entity: string;
  created_at: string;
  details: Record<string, unknown> | null;
};

const entityNames: Record<string, string> = {
  academic_years: "سنة دراسية",
  levels: "مستوى",
  subjects: "مادة",
  units: "وحدة",
  lessons: "درس",
  questions: "سؤال",
  profiles: "ملف إداري",
  users: "حساب",
  settings: "إعداد",
  releases: "إصدار",
};

const actionNames: Record<string, string> = {
  insert: "أضاف",
  update: "عدّل",
  delete: "حذف",
  publish: "نشر",
  login: "سجّل دخولًا إلى",
};

const actionIcons: Record<string, string> = {
  insert: "plus",
  update: "pencil",
  delete: "trash",
  publish: "send",
  login: "shield",
};

async function loadSnapshot(): Promise<Snapshot> {
  const [levelsQ, subjectsQ, unitsQ, lessonsQ, questionsQ, publishedQ, draftsQ, hiddenQ, loginsQ, failedQ, auditQ] =
    await Promise.all([
      supabase.from("levels").select("id,name"),
      supabase.from("subjects").select("id,name,icon,tone,level_id"),
      supabase.from("units").select("id,subject_id,active"),
      supabase
        .from("lessons")
        .select("id,title,status,unit_id,updated_at", { count: "exact" })
        .order("updated_at", { ascending: false })
        .limit(200),
      supabase.from("questions").select("lesson_id", { count: "exact" }),
      supabase.from("lessons").select("id", { count: "exact", head: true }).eq("status", "published"),
      supabase.from("lessons").select("id", { count: "exact", head: true }).eq("status", "draft"),
      supabase.from("lessons").select("id", { count: "exact", head: true }).eq("status", "hidden"),
      supabase
        .from("admin_login_attempts")
        .select("success,created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .limit(300),
      supabase.from("admin_login_attempts").select("id", { count: "exact", head: true }).eq("success", false),
      supabase
        .from("admin_audit_log")
        .select("id,actor_email,action,entity,created_at,details")
        .order("created_at", { ascending: false })
        .limit(9),
    ]);

  const failure = [levelsQ, subjectsQ, unitsQ, lessonsQ, questionsQ, loginsQ, auditQ].find((result) => result.error);
  if (failure?.error) throw new Error(failure.error.message);

  const levels = (levelsQ.data ?? []) as LevelRow[];
  const subjects = (subjectsQ.data ?? []) as SubjectRow[];
  const units = (unitsQ.data ?? []) as UnitRow[];
  const lessonRows = (lessonsQ.data ?? []) as LessonRow[];
  const questions = (questionsQ.data ?? []) as { lesson_id: string | null }[];
  const logins = (loginsQ.data ?? []) as LoginRow[];
  const auditRows = (auditQ.data ?? []) as AuditRow[];

  const levelById = new Map(levels.map((level) => [level.id, level.name]));
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const unitById = new Map(units.map((unit) => [unit.id, unit]));

  const unitsPerSubject = new Map<string, number>();
  for (const unit of units) {
    if (!unit.subject_id) continue;
    unitsPerSubject.set(unit.subject_id, (unitsPerSubject.get(unit.subject_id) ?? 0) + 1);
  }

  const questionsPerLesson = new Map<string, number>();
  for (const question of questions) {
    if (!question.lesson_id) continue;
    questionsPerLesson.set(question.lesson_id, (questionsPerLesson.get(question.lesson_id) ?? 0) + 1);
  }

  const recentLessons: RecentLesson[] = lessonRows.slice(0, 6).map((lesson) => {
    const unit = lesson.unit_id ? unitById.get(lesson.unit_id) : undefined;
    const subject = unit?.subject_id ? subjectById.get(unit.subject_id) : undefined;
    return {
      id: lesson.id,
      title: lesson.title,
      status: lesson.status,
      updatedAt: lesson.updated_at,
      subject: subject?.name ?? null,
      level: subject?.level_id ? (levelById.get(subject.level_id) ?? null) : null,
      icon: subject?.icon ?? "book-open",
      tone: subject?.tone ?? "brand",
    };
  });

  const audit: AuditEntry[] = auditRows.map((row) => {
    const detail = row.details ?? {};
    const subject = typeof detail.title === "string" ? detail.title : typeof detail.name === "string" ? detail.name : null;
    return {
      id: row.id,
      actor: row.actor_email ?? "مستخدم إداري",
      action: actionNames[row.action] ?? row.action,
      entity: entityNames[row.entity] ?? row.entity,
      subject,
      icon: actionIcons[row.action] ?? "shield",
      time: relativeTime(row.created_at),
    };
  });

  return {
    lessons: lessonsQ.count ?? lessonRows.length,
    published: publishedQ.count ?? 0,
    drafts: draftsQ.count ?? 0,
    hidden: hiddenQ.count ?? 0,
    units: units.length,
    unitsActive: units.filter((unit) => unit.active).length,
    subjects: subjects.length,
    questions: questionsQ.count ?? questions.length,
    linkedQuestions: questions.filter((question) => question.lesson_id).length,
    logins: loginsQ.count ?? logins.length,
    failedLogins: failedQ.count ?? logins.filter((login) => !login.success).length,
    recentLessons,
    audit,
    lessonSeries: dailyBuckets(lessonRows.map((lesson) => lesson.updated_at)),
    loginSeries: dailyBuckets(logins.map((login) => login.created_at)),
    unitBars: topBars([...unitsPerSubject.values()]),
    questionBars: topBars([...questionsPerLesson.values()]),
  };
}

const LIVE_REFRESH_MS = 30_000;

export default function AdminHome() {
  const { profile } = useAdmin();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [clock, setClock] = useState<Clock | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    setError(null);
    try {
      const next = await loadSnapshot();
      setSnapshot(next);
      setUpdatedAt(new Date().toISOString());
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "خطأ غير متوقع في الاتصال بقاعدة البيانات.");
    } finally {
      inFlight.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = window.setInterval(refreshWhenVisible, LIVE_REFRESH_MS);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
    };
  }, [load]);

  useEffect(() => {
    const now = new Date();
    const hour = now.getHours();
    setClock({
      greeting: hour < 12 ? "صباح الخير" : hour < 18 ? "مساء الخير" : "مساء النور",
      date: new Intl.DateTimeFormat("ar-MA-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now),
    });
  }, []);

  if (loading && !snapshot) return <DashboardSkeleton />;
  if (!snapshot) return <DashboardError message={error ?? "لم تُرجع قاعدة البيانات أي بيانات."} onRetry={() => void load()} />;

  return (
    <DashboardView
      snapshot={snapshot}
      name={profile?.display_name ?? "مدير رفيق"}
      clock={clock}
      staleError={error}
      updatedAt={updatedAt}
      refreshing={refreshing}
      onRefresh={() => void load()}
      onRetry={() => void load()}
    />
  );
}
