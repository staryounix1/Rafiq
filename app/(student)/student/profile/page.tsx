"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { SignOutButton } from "@/components/platform/sign-out-button";
import { ExplorerProfile } from "@/components/platform/student-profile-explorer";
import { JuniorProfile } from "@/components/platform/student-profile-junior";
import { useStudentTheme } from "@/components/platform/student-catalog";
import { Avatar, Progress, Screen, SectionHead, Skeleton } from "@/components/ui";
import { children, parent, subjects } from "@/lib/data";

export default function StudentProfilePage() {
  const child = children[0];
  const best = [...subjects].sort((a, b) => b.progress - a.progress)[0];
  const { catalog, theme, settled } = useStudentTheme();

  if (!settled) {
    return (
      <div className="min-h-dvh bg-[#FFF7EE] px-5 pb-10 pt-6" aria-busy="true">
        <Skeleton className="h-9 w-9 rounded-full" />
        <Skeleton className="mx-auto mt-6 h-20 w-20 rounded-full" />
        <Skeleton className="mx-auto mt-3 h-5 w-32" />
        <Skeleton className="mt-6 h-32 w-full rounded-[26px]" />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Skeleton className="h-[104px] rounded-[22px]" />
          <Skeleton className="h-[104px] rounded-[22px]" />
        </div>
      </div>
    );
  }

  // Preschool to third primary year: the «البراعم» profile.
  if (theme === "junior") {
    return (
      <JuniorProfile
        catalog={catalog}
        name={child.name}
        grade={catalog?.level?.name ?? child.grade}
        streak={child.streak}
        points={child.points}
        parentName={parent.name}
      />
    );
  }

  // Grades 4–6 get the Explorer profile with the trophy cabinet.
  if (theme === "explorer") {
    return (
      <ExplorerProfile
        catalog={catalog}
        name={child.name}
        initial={child.initial}
        grade={child.grade}
        school={child.school}
        parentName={parent.name}
        streak={child.streak}
        points={child.points}
        attendance={child.attendance}
      />
    );
  }

  return (
    <Screen>
      <TopBar title="حسابي" sub="ملفي في رفيق" back="/student" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="card text-center">
          <Avatar initial={child.initial} tone="coral" size="mx-auto h-20 w-20 text-[28px]" />
          <h2 className="mt-2.5 font-display text-[19px] font-semibold">{child.name}</h2>
          <p className="meta mt-0.5">{child.grade} · {child.school}</p>
          <div className="mt-3 flex justify-center gap-1.5">
            <span className="chip bg-amber-soft text-amber-deep">
              <Icon name="flame" size={11} />
              {child.streak} أيام
            </span>
            <span className="chip bg-brand-soft text-brand">
              <Icon name="star" size={11} />
              {child.points} نقطة
            </span>
          </div>
          <div className="mt-4 grid grid-cols-3 divide-x divide-x-reverse divide-surface-high rounded-lg bg-surface-low py-3">
            <div>
              <p className="font-display text-[16px] font-semibold">3/4</p>
              <p className="text-[9.5px] text-outline">دروس اليوم</p>
            </div>
            <div>
              <p className="font-display text-[16px] font-semibold">{child.attendance}%</p>
              <p className="text-[9.5px] text-outline">الحضور</p>
            </div>
            <div>
              <p className="font-display text-[16px] font-semibold">4</p>
              <p className="text-[9.5px] text-outline">المستوى</p>
            </div>
          </div>
        </div>

        <SectionHead title="مفضّلاتي" />
        <div className="card">
          <div className="flex items-center gap-3">
            <span className="icon-bubble h-10 w-10 bg-success-soft text-success">
              <Icon name="star" size={18} />
            </span>
            <div className="flex-1">
              <p className="text-[12.5px] font-bold">أقوى مادة لديّ</p>
              <p className="text-[10.5px] text-outline">{best.name} · إتقان {best.progress}%</p>
            </div>
            <Progress value={best.progress} tone="success" className="w-16" height="h-1.5" />
          </div>
        </div>

        <SectionHead title="أسرتي" />
        <div className="card flex items-center gap-3">
          <Avatar initial="س" tone="brand" size="h-10 w-10 text-[15px]" />
          <div className="flex-1">
            <p className="text-[12.5px] font-bold">{parent.name}</p>
            <p className="text-[10.5px] text-outline">والدتي · تتابع تقدّمي</p>
          </div>
          <Link href="/parent" className="btn-soft btn-sm">
            حساب الأسرة
          </Link>
        </div>

        <SectionHead title="الإعدادات" />
        <div className="card divide-y divide-surface-high p-0">
          {[
            { icon: "headphones", title: "قراءة الدروس بصوت", desc: "استمع بدل القراءة" },
            { icon: "moon", title: "الوضع الليلي", desc: "مريح للعين مساءً" },
            { icon: "shield", title: "الخصوصية", desc: "من يرى تقدّمي" },
            { icon: "headphones", title: "مساعدة", desc: "تحدّث مع رفيق" },
          ].map((r) => (
            <div key={r.title} className="flex items-center gap-3 px-4 py-3">
              <span className="icon-bubble h-8 w-8 bg-surface-mid text-muted">
                <Icon name={r.icon} size={15} />
              </span>
              <div className="flex-1">
                <p className="text-[12.5px] font-bold">{r.title}</p>
                <p className="text-[10.5px] text-outline">{r.desc}</p>
              </div>
              <Icon name="chevron-left" size={15} className="text-outline" />
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link href="/parent" className="btn-secondary btn-sm">
            <Icon name="users" size={14} />
            منصة الوالدين
          </Link>
          <Link href="/teacher" className="btn-secondary btn-sm">
            <Icon name="school" size={14} />
            منصة الأستاذ
          </Link>
        </div>

        <SignOutButton redirectTo="/student/login" className="btn-ghost mt-3 w-full text-danger" />
        <p className="mt-3 text-center text-[10px] text-outline">رفيق · نسخة التلميذ 1.0</p>
      </main>
    </Screen>
  );
}
