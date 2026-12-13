import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/ui";
import { children } from "@/lib/data";

const medals = [
  {
    id: "fatiha",
    title: "حافظ الفاتحة",
    image: "/generated/medal-fatiha.jpg",
    bg: "#FDF3D8",
    state: "done" as const,
  },
  {
    id: "hearing",
    title: "المستمع الحكيم",
    image: "/generated/medal-hearing.jpg",
    bg: "#E8F4E2",
    state: "done" as const,
  },
  {
    id: "prayer",
    title: "بطل الصلاة",
    image: "/generated/medal-prayer.jpg",
    bg: "#FDEDE4",
    state: "progress" as const,
    progress: 80,
  },
  {
    id: "reader",
    title: "قارئ المستقبل",
    image: "/generated/medal-reader.jpg",
    bg: "#EDEFF3",
    state: "locked" as const,
  },
];

const weekDays = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];

export default function AchievementsPage() {
  const child = children[0];
  const firstName = child.name.split(" ")[0];
  const week = child.weekMinutes;
  const weekTotal = week.reduce((sum, value) => sum + value, 0);
  const peak = Math.max(...week);

  return (
    <Screen className="bg-[#FFFCF6] text-[#3E2A1E]">
      <header className="relative h-[236px] overflow-hidden rounded-b-[34px] bg-[linear-gradient(225deg,#ED6337_0%,#F2875F_55%,#F9B79B_100%)]">
        <svg aria-hidden viewBox="0 0 390 300" className="pointer-events-none absolute inset-0 h-full w-full">
          {[
            [50, 66, 10],
            [148, 34, 6],
            [236, 92, 6],
            [334, 40, 9],
            [92, 128, 5],
            [300, 112, 4],
          ].map(([x, y, r]) => (
            <path
              key={`${x}-${y}`}
              d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`}
              fill="#FFFFFF"
              opacity="0.65"
            />
          ))}
        </svg>

        <svg aria-hidden viewBox="0 0 220 170" className="pointer-events-none absolute bottom-[22px] start-[-18px] w-[238px]">
          <g fill="#FDE6CC">
            <ellipse cx="120" cy="160" rx="104" ry="24" />
            <ellipse cx="48" cy="164" rx="44" ry="19" />
            <ellipse cx="192" cy="166" rx="36" ry="16" />
            <path d="M64 132c0-27 23-48 50-48s50 21 50 48z" />
            <rect x="111" y="58" width="7" height="30" rx="3.5" />
            <path d="M105 64c0-5 4-9 9.5-9s9.5 4 9.5 9z" />
            <path d="M96 44a10 10 0 1 0 7 17 8 8 0 1 1-7-17z" />
            <path d="M170 138c0-19 15-34 34-34s34 15 34 34z" opacity="0.9" />
            <rect x="200" y="82" width="6" height="26" rx="3" opacity="0.9" />
            <path d="M196 87c0-4 3-7 7-7s7 3 7 7z" opacity="0.9" />
            <path d="M18 138c0-16 12-29 28-29s28 13 28 29z" opacity="0.75" />
          </g>
        </svg>

        <svg
          aria-hidden
          viewBox="0 0 390 200"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[136px] w-full"
        >
          <path d="M0 4C100-10 200 40 390 116v84H0z" fill="#FFFCF6" />
        </svg>

        <div className="relative flex h-full flex-col px-5 pb-5 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Pill>
                <Icon name="star" size={17} className="fill-current text-[#F7B733]" />
                <span className="text-[14px] font-bold text-[#3E2A1E]">{child.points}</span>
              </Pill>
              <Pill>
                <Icon name="flame" size={17} className="fill-current text-[#F2892F]" />
                <span className="text-[14px] font-bold text-[#3E2A1E]">{child.streak} أيام</span>
              </Pill>
            </div>
            <div className="relative shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/generated/avatar-boy.jpg"
                alt={child.name}
                className="h-[88px] w-[88px] rounded-full border-4 border-white/90 object-cover shadow-[0_6px_16px_rgba(120,52,24,0.25)]"
              />
              <span className="absolute -bottom-1 start-[-8px] flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-white bg-[#F7B733] text-white shadow">
                <Icon name="star" size={15} className="fill-current" strokeWidth={0} />
              </span>
            </div>
          </div>

          <div className="mt-2 text-left">
            <h1 className="font-display text-[32px] font-bold leading-tight text-[#33221A]">{firstName}</h1>
            <p className="mt-1 text-[16px] font-bold text-[#33221A]">
              <span aria-hidden>👑</span> بطل التزكية الصغير
            </p>
            <p className="mt-1.5 text-[12px] leading-6 text-[#7A5B48]">
              أنت تصنع مستقبلاً أجمل بالعلم والعمل الصالح!
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pb-10 pt-6">
        <SectionHeading title="أوسمتي وإنجازاتي" href="#badges" />

        <section id="badges" className="grid grid-cols-2 gap-3 [direction:ltr]">
          {medals.map((medal) => (
            <article
              key={medal.id}
              className="overflow-hidden rounded-[22px] pb-3 shadow-[0_2px_10px_rgba(140,96,60,0.06)] [direction:rtl]"
              style={{ backgroundColor: medal.bg }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={medal.image}
                alt=""
                aria-hidden
                className="h-[124px] w-full object-contain p-1.5"
                loading="lazy"
              />
              <p
                className={`px-2 text-center text-[13.5px] font-bold ${
                  medal.state === "locked" ? "text-[#4C5666]" : "text-[#4A3427]"
                }`}
              >
                {medal.title}
              </p>

              {medal.state === "done" ? (
                <span className="mx-auto mt-2 flex w-fit items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#256B3A] text-white">
                    <Icon name="check" size={11} strokeWidth={3} />
                  </span>
                  <span className="text-[11.5px] font-bold text-[#256B3A]">مكتمل</span>
                </span>
              ) : null}

              {medal.state === "progress" ? (
                <div className="mt-2 flex items-center gap-2 px-2.5">
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/85">
                    <span
                      className="block h-full rounded-full bg-[linear-gradient(90deg,#F98F63,#EF6B3E)]"
                      style={{ width: `${medal.progress}%` }}
                    />
                  </span>
                  <span className="text-[11.5px] font-bold text-[#BC4420]">{medal.progress}%</span>
                </div>
              ) : null}

              {medal.state === "locked" ? (
                <>
                  <span className="mx-auto mt-2 flex w-fit items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1">
                    <Icon name="lock" size={11} className="text-[#4C5666]" />
                    <span className="text-[11.5px] font-bold text-[#4C5666]">مقفل</span>
                  </span>
                  <p className="mt-1.5 px-3 text-center text-[8.5px] leading-4 text-[#4F5A69]">
                    أكمل المزيد من الدروس لفتح هذا الوسام
                  </p>
                </>
              ) : null}
            </article>
          ))}
        </section>

        <SectionHeading title="إحصائيات تعلّمي هذا الأسبوع" icon="chart" href="#stats" />

        <section id="stats" className="rounded-[24px] bg-white p-3 shadow-[0_2px_10px_rgba(140,96,60,0.06)]">
          <div className="flex items-stretch gap-2.5">
            <div className="flex flex-1 items-end justify-between gap-1 px-0.5 pb-1">
              {week.map((minutes, index) => (
                <div key={weekDays[index]} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-[#4A3427]">{minutes}</span>
                  <span
                    className="w-full rounded-t-full bg-[linear-gradient(180deg,#7ED08A,#5DC174)]"
                    style={{ height: `${Math.max(10, Math.round((minutes / peak) * 56))}px` }}
                  />
                  <span className="whitespace-nowrap text-[8px] text-[#6F5C4F]">{weekDays[index]}</span>
                </div>
              ))}
            </div>
            <div className="flex w-[122px] shrink-0 flex-col gap-2">
              <div className="rounded-2xl bg-[#F1F7E6] p-2.5 text-center">
                <span className="mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#3E8C57]">
                  <Icon name="clock" size={15} strokeWidth={2} />
                </span>
                <p className="mt-1 font-display text-[24px] font-bold leading-none text-[#2F5B3C]">{weekTotal}</p>
                <p className="mt-1 text-[9.5px] leading-4 text-[#4E6746]">دقيقة هذا الأسبوع</p>
              </div>
              <div className="rounded-2xl bg-[#EAF6E3] px-2 py-1.5 text-center">
                <p className="flex items-center justify-center gap-1 text-[12px] font-bold text-[#26643C]">
                  <Icon name="arrow-up-right" size={13} strokeWidth={2.6} />+ 12%
                </p>
                <p className="mt-0.5 text-[8px] leading-3.5 text-[#4F6A46]">مقارنة بالأسبوع الماضي</p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </Screen>
  );
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 shadow-[0_3px_10px_rgba(120,52,24,0.12)]">
      {children}
    </span>
  );
}

function SectionHeading({ title, href, icon = "award" }: { title: string; href: string; icon?: string }) {
  return (
    <div className="mb-3 mt-6 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-1.5 text-[16px] font-bold text-[#33221A]">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F7B733] text-white shadow-[0_2px_6px_rgba(247,183,51,0.4)]">
          <Icon name={icon} size={13} className="fill-current" strokeWidth={0} />
        </span>
        {title}
      </h2>
      <Link
        href={href}
        className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[10.5px] font-bold text-[#6B5748] shadow-[0_1px_6px_rgba(140,96,60,0.1)]"
      >
        <Icon name="chevron-left" size={12} />
        عرض الكل
      </Link>
    </div>
  );
}
