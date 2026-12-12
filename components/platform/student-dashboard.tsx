"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { Badge, EmptyState, LoadingCard, Progress, SectionHead, Skeleton, cn, toneStyles } from "@/components/ui";
import {
  lessonLink,
  lessonProgress,
  nextLesson,
  useStudentCatalog,
} from "@/components/platform/student-catalog";
import type { CatalogSubject, NextLesson } from "@/components/platform/student-catalog";
import type { Tone } from "@/lib/data";

function dbTone(tone?: string | null): Tone {
  if (tone === "mint") return "success";
  if (tone === "coral") return "coral";
  if (tone === "amber") return "amber";
  return "brand";
}

// The home screen reads the same catalog as /student/lessons: the hero card is
// the lesson the learner would open next, and موادّي is their level's real
// subjects — never fixture content from another level.
export function StudentDashboard({ streak, points }: { streak: number; points: number }) {
  const { catalog, loading, error, reload } = useStudentCatalog();
  const next = nextLesson(catalog);
  const subjects = catalog?.subjects ?? [];
  const totalLessons = subjects.reduce((total, subject) => total + subject.lessons.length, 0);
  const doneLessons = subjects.reduce(
    (total, subject) => total + subject.lessons.filter((lesson) => lessonProgress(lesson) >= 100).length,
    0,
  );

  return (
    <>
      {loading ? (
        <LoadingCard lines={3} />
      ) : error ? (
        <div className="card">
          <p className="text-[13px] font-bold text-danger">تعذّر تحميل مقررات مستواك</p>
          <p className="mt-1 break-words text-[11.5px] leading-5 text-danger/80">{error}</p>
          <button type="button" onClick={reload} className="btn-secondary btn-sm mt-3">
            <Icon name="refresh" size={15} />
            إعادة المحاولة
          </button>
        </div>
      ) : !next ? (
        <EmptyState
          icon="book-open"
          title="لا دروس منشورة لمستواك بعد"
          body="نُجهّز دروس مستواك الأول. سيجد ولي أمرك كل ما يُنشر في «دروسي»."
        />
      ) : (
        <NextLessonCard next={next} />
      )}

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-amber-soft px-2 py-3 text-center">
          <Icon name="flame" size={18} className="mx-auto text-amber-deep" />
          <p className="mt-1 font-display text-[15px] font-semibold tabular-nums text-amber-ink">
            {streak} أيام
          </p>
          <p className="text-[9.5px] text-amber-deep/70">سلسلة</p>
        </div>
        <div className="rounded-xl bg-brand-soft px-2 py-3 text-center">
          <Icon name="star" size={18} className="mx-auto text-brand" />
          <p className="mt-1 font-display text-[15px] font-semibold tabular-nums text-brand">{points}</p>
          <p className="text-[9.5px] text-brand/60">نقطة</p>
        </div>
        <div className="rounded-xl bg-success-soft px-2 py-3 text-center">
          <Icon name="target" size={18} className="mx-auto text-success" />
          <p className="mt-1 font-display text-[15px] font-semibold tabular-nums text-success">
            {loading ? "—" : `${doneLessons}/${totalLessons}`}
          </p>
          <p className="text-[9.5px] text-success/60">دروس مكتملة</p>
        </div>
      </div>

      <SectionHead title="موادّي" action="الكل" href="/student/lessons" />
      {loading ? (
        <div className="grid grid-cols-2 gap-2.5" aria-hidden>
          <Skeleton className="h-[104px] rounded-lg" />
          <Skeleton className="h-[104px] rounded-lg" />
          <Skeleton className="h-[104px] rounded-lg" />
          <Skeleton className="h-[104px] rounded-lg" />
        </div>
      ) : subjects.length === 0 ? (
        <p className="rounded-xl border border-surface-high bg-white p-3.5 text-[12px] leading-5 text-muted">
          ستظهر موادّ مستواك هنا بمجرد نشر أول درس فيه.
        </p>
      ) : (
        <SubjectGrid subjects={subjects} />
      )}
    </>
  );
}

export function NextLessonCard({ next }: { next: NextLesson }) {
  const pct = lessonProgress(next.lesson);
  const tone = dbTone(next.subject.tone);
  return (
    <Link href={lessonLink(next.lesson)} className="card pressable block">
      <div className="flex items-center justify-between gap-2">
        <Badge tone="coral">
          <Icon name="play" size={11} />
          {pct > 0 ? "أكمل من حيث توقفت" : "الدرس القادم"}
        </Badge>
        <span className="flex items-center gap-1 text-[10.5px] font-bold text-outline">
          <Icon name="clock" size={12} />
          {next.lesson.duration} دقيقة
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className={cn("icon-bubble h-12 w-12", toneStyles[tone].soft, toneStyles[tone].text)}>
          <Icon name={next.subject.icon || "book-open"} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[16px] font-semibold">{next.lesson.title}</p>
          <p className="meta mt-0.5 leading-5">
            {next.subject.name} · {next.group.title}
            {next.entry.entry ? ` · مدخل ${next.entry.entry}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Progress value={pct} tone="coral" />
        <span className="text-[11px] font-bold tabular-nums text-coral-deep">{pct}%</span>
      </div>
      <div className="mt-3 flex h-10 items-center justify-center gap-2 rounded-md bg-[#C0472F] text-[13px] font-bold text-white">
        <Icon name="play" size={16} />
        {pct > 0 ? "متابعة الدرس" : "ابدأ الدرس"}
      </div>
    </Link>
  );
}

export function SubjectGrid({ subjects }: { subjects: CatalogSubject[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {subjects.map((subject) => {
        const tone = dbTone(subject.tone);
        const done = subject.lessons.filter((lesson) => lessonProgress(lesson) >= 100).length;
        const pct = subject.lessons.length ? Math.round((done / subject.lessons.length) * 100) : 0;
        return (
          <Link
            key={subject.id}
            href={`/student/lessons?subject=${subject.id}`}
            className="pressable card p-3"
          >
            <span className={cn("icon-bubble h-10 w-10 rounded-[14px]", toneStyles[tone].soft, toneStyles[tone].text)}>
              <Icon name={subject.icon || "book-open"} size={20} />
            </span>
            <p className="mt-2 truncate text-[13px] font-bold">{subject.name}</p>
            <div className="mt-2 flex items-center gap-1.5">
              <Progress value={pct} tone={tone} height="h-1.5" />
              <span className="text-[9.5px] font-bold tabular-nums text-outline">{pct}%</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
