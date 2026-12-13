"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { AccountFirstName } from "@/components/platform/account-name";
import { StudentDashboard } from "@/components/platform/student-dashboard";
import { useStudentCatalog } from "@/components/platform/student-catalog";
import { ExplorerHome } from "@/components/platform/student-home-explorer";
import { JuniorHome } from "@/components/platform/student-home-junior";
import { Avatar, Screen, SectionHead, Skeleton } from "@/components/ui";
import { children, lessons } from "@/lib/data";
import { studentTheme } from "@/lib/junior-theme";

// The level arrives once per session; until it does, a neutral skeleton stands
// in for the home screen so the old design never paints before «البراعم» or
// «المستكشف» takes over a moment later.
function StudentHomeSkeleton() {
  return (
    <div className="min-h-dvh bg-surface-low px-5 pb-10 pt-6" aria-busy="true">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-24 rounded-full" />
        <Skeleton className="h-11 w-11 rounded-full" />
      </div>
      <Skeleton className="mt-6 h-4 w-28" />
      <Skeleton className="mt-3 h-7 w-2/3" />
      <Skeleton className="mt-6 h-44 w-full rounded-[26px]" />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Skeleton className="h-[128px] rounded-[24px]" />
        <Skeleton className="h-[128px] rounded-[24px]" />
        <Skeleton className="h-[128px] rounded-[24px]" />
        <Skeleton className="h-[128px] rounded-[24px]" />
      </div>
    </div>
  );
}

export default function StudentHome() {
  const child = children[0];
  const lesson = lessons[0];
  const { catalog, loading } = useStudentCatalog();
  const theme = studentTheme(catalog?.level);

  if (!catalog) {
    if (loading) return <StudentHomeSkeleton />;
    return (
      <Screen>
        <div className="flex flex-1 items-center justify-center px-6 py-16">
          <div className="w-full max-w-sm rounded-2xl border border-danger/30 bg-danger/5 p-5 text-center">
            <Icon name="alert" size={26} className="mx-auto text-danger" />
            <p className="mt-3 text-[14px] font-bold text-danger">تعذّر تحميل بيانات مستواك</p>
            <p className="mt-1 text-[12px] leading-6 text-danger/80">
              تحقّق من الاتصال ثم أعد فتح الصفحة.
            </p>
          </div>
        </div>
      </Screen>
    );
  }

  if (theme === "junior") {
    return (
      <JuniorHome
        catalog={catalog}
        loading={loading}
        streak={child.streak}
        points={child.points}
      />
    );
  }

  if (theme === "explorer") {
    return (
      <ExplorerHome
        catalog={catalog}
        loading={loading}
        streak={child.streak}
        points={child.points}
      />
    );
  }

  return (
    <Screen>
      <section className="relative overflow-hidden rounded-b-[32px] bg-coral-deep px-5 pb-20 pt-5 text-white sm:px-7 sm:pt-6 lg:pb-24">
        <div className="pointer-events-none absolute -left-10 -top-14 h-44 w-44 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -right-6 top-24 h-24 w-24 rounded-full border-[6px] border-white/10" />
        <div className="relative flex items-center justify-between">
          <Wordmark tone="light" />
          <div className="flex items-center gap-2">
            <span className="flex h-11 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[12px] font-bold">
              <Icon name="flame" size={16} className="text-amber" />
              {child.streak}
            </span>
            <Avatar initial={child.initial} tone="coral" size="h-11 w-11 text-[16px]" />
          </div>
        </div>
        <p className="relative mt-6 text-[13px] font-medium text-white/85">
          أهلاً <AccountFirstName fallback="بك" /> 👋
        </p>
        <h1 className="relative mt-1 font-display text-[26px] font-semibold leading-snug sm:text-[29px]">
          جاهز لمغامرة اليوم؟
        </h1>
        <p className="relative mt-2 max-w-[260px] text-[12.5px] leading-6 text-white/82 sm:max-w-[420px] sm:text-[13.5px]">
          درسك القادم جاهز في «دروسي». عشر دقائق وتتعلّم شيئًا جديدًا.
        </p>
      </section>

      <main className="relative z-10 -mt-14 flex-1 px-5 pb-8 sm:px-6 lg:px-7">
        <StudentDashboard streak={child.streak} points={child.points} />

        <SectionHead title="تحدّي اليوم" />
        <div className="grid-paper overflow-hidden rounded-xl border border-amber/30 bg-amber-soft p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-amber-deep">
              <Icon name="zap" size={22} />
            </span>
            <div className="flex-1">
              <p className="font-display text-[15px] font-semibold text-amber-ink">بطل الكسور</p>
              <p className="mt-1 text-[11.5px] leading-5 text-amber-ink/75">
                أجب على 4 أسئلة واربح 50 نقطة وشارة جديدة.
              </p>
            </div>
          </div>
          <Link href={`/student/quiz/${lesson.id}`} className="btn-coral mt-3 w-full">
            <Icon name="play" size={16} />
            ابدأ التحدّي
          </Link>
        </div>

        <SectionHead title="آخر إنجاز" action="كل الإنجازات" href="/student/achievements" />
        <div className="flex items-center gap-3 rounded-xl border border-surface-high bg-white p-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-soft text-amber-deep">
            <Icon name="flame" size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold">6 أيام متتالية</p>
            <p className="mt-0.5 text-[10.5px] text-outline">واصل وستفتح شارة «المثابر»</p>
          </div>
          <Icon name="chevron-left" size={16} className="text-line" />
        </div>
      </main>
    </Screen>
  );
}
