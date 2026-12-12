"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { AccountFirstName } from "@/components/platform/account-name";
import { lessonLink, lessonProgress, nextLesson, type Catalog } from "@/components/platform/student-catalog";
import { Skeleton } from "@/components/ui";
import { juniorSubjectStyle } from "@/lib/junior-theme";

// Home screen for the «البراعم» theme: preschool and the first three primary
// years. Older levels keep the standard dashboard.
export function JuniorHome({
  catalog,
  loading,
  streak,
  points,
}: {
  catalog: Catalog | null;
  loading: boolean;
  streak: number;
  points: number;
}) {
  const next = nextLesson(catalog);
  const subjects = catalog?.subjects ?? [];
  const heroPct = next ? lessonProgress(next.lesson) : 0;

  return (
    <div className="min-h-dvh bg-[#FFF7EE]">
      <section className="relative overflow-hidden rounded-b-[34px] bg-gradient-to-b from-[#F37B52] via-[#F2895F] to-[#F7AC85] px-5 pb-24 pt-6 text-white">
        <span aria-hidden className="pointer-events-none absolute -left-12 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <span aria-hidden className="pointer-events-none absolute -right-8 top-20 h-24 w-24 rounded-full bg-white/10" />
        <span aria-hidden className="absolute left-24 top-8 text-[11px] text-white/70">✦</span>
        <span aria-hidden className="absolute right-16 top-6 text-[10px] text-white/60">✦</span>

        <div className="relative flex items-center gap-2">
          <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#FFF0DF] text-[#C2703F] ring-2 ring-white/70">
            <Icon name="user" size={28} />
            <span className="absolute -bottom-1 -left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#F7B733] text-white">
              <Icon name="star" size={11} />
            </span>
          </span>
          <div className="flex flex-1 items-center justify-end gap-2">
            <span className="flex h-10 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-bold text-[#4A3728] shadow-sm">
              <Icon name="flame" size={16} className="text-[#F37B52]" />
              {streak} أيام
            </span>
            <span className="flex h-10 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-bold text-[#4A3728] shadow-sm">
              <Icon name="star" size={16} className="text-[#F7B733]" />
              {points}
            </span>
          </div>
        </div>

        <div className="relative mt-5 text-center">
          <p className="text-[15px] font-bold text-white">
            أهلاً <AccountFirstName fallback="بك" /> 👋
          </p>
          <h1 className="mt-1 font-display text-[26px] font-bold leading-snug">
            جاهز لمغامرة اليوم؟
          </h1>
        </div>
      </section>

      <main className="relative z-10 -mt-16 px-5 pb-8">
        {loading ? (
          <Skeleton className="h-44 w-full rounded-[26px]" />
        ) : next ? (
          <section className="relative overflow-hidden rounded-[26px] border border-[#E3F1E7] bg-gradient-to-br from-[#F4FBF6] via-white to-[#FFF7EE] p-4 shadow-[0_20px_50px_-40px_rgba(47,158,99,0.7)]">
            <span aria-hidden className="pointer-events-none absolute -left-6 -top-8 h-24 w-24 rounded-full bg-[#DCEEE2]/70" />
            <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-4 h-28 w-28 rounded-full bg-[#FBE7D2]/80" />
            <div className="relative flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10.5px] font-bold text-[#23744A] shadow-sm">
                  <Icon name="book-open" size={12} />
                  {next.subject.name}
                </span>
                <h2 className="mt-2 font-display text-[22px] font-bold text-[#1F3A2C]">{next.lesson.title}</h2>
                <div className="mt-3 flex items-center gap-2">
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#EAF1E9]">
                    <span className="block h-full rounded-full bg-[#23814F]" style={{ width: `${heroPct}%` }} />
                  </span>
                  <span className="text-[11px] font-bold text-[#1F7A4A]">{heroPct}%</span>
                </div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/generated/junior-mushaf.jpg"
                alt=""
                width={96}
                height={96}
                className="h-24 w-24 shrink-0 rounded-2xl object-cover"
              />
            </div>
            <div className="relative">
              <Link
                href={lessonLink(next.lesson)}
                className="mt-3.5 flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-[#23814F] text-[14px] font-bold text-white shadow-md transition hover:bg-[#288a56] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F9E63]"
              >
                متابعة الدرس
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                  <Icon name="chevron-left" size={14} />
                </span>
              </Link>
            </div>
          </section>
        ) : (
          <section className="rounded-[26px] border border-[#E3F1E7] bg-white p-5 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E4F4EA] text-[#1F7A4A]">
              <Icon name="check-circle" size={24} />
            </span>
            <p className="mt-2 font-display text-[16px] font-bold text-[#26372C]">أنجزت كل دروس مستوىك</p>
            <p className="mt-1 text-[11.5px] text-[#7B6A5A]">عد إلى «دروسي» لتراجع درسًا أو تنتظر درسًا جديدًا.</p>
          </section>
        )}

        <div className="mt-5 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 font-display text-[16px] font-bold text-[#3A2A1F]">
            <Icon name="layers" size={17} className="text-[#1F7A4A]" />
            موادي
          </h2>
          <Link
            href="/student/lessons"
            className="flex items-center gap-0.5 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#6B5747] shadow-sm"
          >
            <Icon name="chevron-right" size={12} />
            عرض الكل
          </Link>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-3">
          {subjects.length === 0 ? (
            <p className="col-span-2 rounded-[22px] border border-[#F3E2CF] bg-white p-4 text-center text-[12px] text-[#7B6A5A]">
              لا توجد مواد منشورة بعد.
            </p>
          ) : (
            subjects.map((subject) => {
              const style = juniorSubjectStyle(subject.name, subject.icon);
              const pct =
                subject.lessons.length > 0
                  ? Math.round(
                      subject.lessons.reduce((sum, lesson) => sum + lessonProgress(lesson), 0) /
                        subject.lessons.length,
                    )
                  : 0;
              const filled = Math.round((pct / 100) * 5);
              return (
                <Link
                  key={subject.id}
                  href={`/student/lessons?subject=${encodeURIComponent(subject.id)}`}
                  className="group flex min-h-[132px] flex-col justify-between rounded-[24px] border p-3 transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{ background: style.soft, borderColor: style.ring, outlineColor: style.accent }}
                >
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/80 shadow-sm"
                    style={{ color: style.accent }}
                  >
                    <Icon name={style.icon} size={22} />
                  </span>
                  <div>
                    <p className="mt-2 text-[12.5px] font-bold text-[#3A2A1F]">{subject.name}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="flex gap-1" aria-label={`الإنجاز ${pct}%`}>
                        {Array.from({ length: 5 }).map((_, index) => (
                          <span
                            key={index}
                            className="h-1.5 w-4 rounded-full"
                            style={{ background: index < filled ? style.accent : "#E7DED2" }}
                          />
                        ))}
                      </span>
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-white/85"
                        style={{ color: style.accent }}
                      >
                        <Icon name="chevron-left" size={13} />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}
