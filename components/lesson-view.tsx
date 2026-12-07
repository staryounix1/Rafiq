"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, Screen } from "@/components/ui";
import { LessonRenderer } from "@/components/lesson-renderer";
import { useContent } from "@/lib/content/provider";
import { useFeatureFlag } from "@/lib/app-config";

export function LessonView({ back, audience }: { back: string; audience: "student" | "parent" }) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-[13px] text-outline">جارٍ تحميل الدرس…</div>}>
      <View back={back} audience={audience} />
    </Suspense>
  );
}

function View({ back, audience }: { back: string; audience: "student" | "parent" }) {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const { lessonById, lessonBySlug, loading, offline } = useContent();
  const lesson = lessonById(id) ?? lessonBySlug(id);
  const interactiveLessons = useFeatureFlag("interactive_lessons");

  if (!lesson) {
    return (
      <Screen>
        <TopBar title="الدرس" back={back} />
        <main className="flex-1 px-5 pb-8 pt-10 text-center">
          <Icon name="book-open" className="mx-auto h-10 w-10 text-outline" />
          <p className="mt-3 font-display text-[16px] font-semibold">{loading ? "جارٍ تحميل الدرس…" : "الدرس غير متاح"}</p>
          <p className="mt-1 text-[12px] leading-6 text-outline">
            {loading ? "لحظات…" : offline ? "لا يوجد اتصال ولم يُحمَّل الدرس على هذا الجهاز بعد." : "ربما أُخفي الدرس أو لم يُنشر بعد."}
          </p>
          <Link href={back} className="btn-soft btn-sm mt-4 inline-flex">
            العودة إلى الدروس
          </Link>
        </main>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title={lesson.title} sub={`${lesson.duration} دقيقة · ${lesson.objectives.length} أهداف`} back={back} />
      <main className="flex-1 px-5 pb-10 pt-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="brand">درس منشور</Badge>
          <span className="chip border border-surface-high bg-white text-muted">الإصدار {lesson.published_version}</span>
          {audience === "parent" ? <span className="chip bg-brand-soft text-brand">معاينة ولي الأمر</span> : null}
        </div>

        {lesson.summary ? <p className="mt-3 text-[13px] leading-6 text-muted">{lesson.summary}</p> : null}

        {lesson.objectives.length ? (
          <div className="mt-4 card p-3.5">
            <p className="flex items-center gap-1.5 text-[12px] font-bold text-brand">
              <Icon name="target" size={15} />
              أهداف الدرس
            </p>
            <ul className="mt-2 space-y-1.5">
              {lesson.objectives.map((o, i) => (
                <li key={i} className="flex gap-2 text-[12px] leading-6 text-muted">
                  <Icon name="check-circle" size={13} className="mt-1 shrink-0 text-success" />
                  {o}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <article className="card mt-4 p-4">
          <LessonRenderer blocks={lesson.content} />
        </article>

        {lesson.skills.length ? (
          <div className="mt-4">
            <p className="meta mb-2">مهارات يكتسبها المتعلم</p>
            <div className="flex flex-wrap gap-1.5">
              {lesson.skills.map((s, i) => (
                <span key={i} className="chip border border-surface-high bg-white text-muted">
                  {s}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {interactiveLessons ? (
          <Link href={`/${audience}/lessons/experience?id=${lesson.id}`} className="btn mt-5 w-full">
            <Icon name="play" size={15} />
            ابدأ التجربة التفاعلية
          </Link>
        ) : (
          <p className="mt-5 rounded-md bg-surface-low px-3 py-2 text-center text-[12px] text-outline">
            التجربة التفاعلية موقوفة مؤقتًا من الإدارة.
          </p>
        )}

        {audience === "student" && lesson.id === "geometry-areas" ? (
          <Link href="/student/quiz/geometry-areas" className="btn-soft mt-2 w-full">
            <Icon name="zap" size={15} />
            ابدأ التحدّي السريع
          </Link>
        ) : null}

        {offline ? <p className="mt-4 text-center text-[11px] text-outline">يُعرض المحتوى من النسخة المحفوظة على الجهاز.</p> : null}
      </main>
    </Screen>
  );
}
