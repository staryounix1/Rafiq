import Link from "next/link";
import { notFound } from "next/navigation";
import { WeekBars, Sparkline } from "@/components/charts";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Avatar, Badge, Progress, Screen, SectionHead, Stat, toneStyles } from "@/components/ui";
import { achievements, children } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return children.map(({ id }) => ({ id }));
}

export default async function ChildProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const child = children.find((c) => c.id === id);
  if (!child) notFound();

  const total = child.weekMinutes.reduce((a, b) => a + b, 0);
  const tone = child.id === "yassine" ? "coral" : "brand";

  return (
    <Screen>
      <TopBar
        title={child.name}
        sub={`${child.age} سنوات · ${child.grade}`}
        back="/parent/children"
        action={
          <Link href="/parent/assistant" aria-label="رسالة" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Icon name="message" size={18} />
          </Link>
        }
      />

      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="card">
          <div className="flex items-center gap-3.5">
            <Avatar initial={child.initial} tone={tone} size="h-16 w-16 text-[24px]" online={child.connected} />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[19px] font-semibold">{child.name}</h2>
              <p className="meta mt-1">{child.school}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone={child.connected ? "success" : "amber"}>
                  <Icon name="smartphone" size={11} />
                  {child.connected ? "الجهاز مرتبط" : "بانتظار الربط"}
                </Badge>
                <Badge tone="brand">
                  <Icon name="flame" size={11} />
                  {child.streak} أيام متتالية
                </Badge>
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat value={String(child.points)} label="النقاط" tone="brand" />
            <Stat value={`${child.attendance}%`} label="الحضور" tone="success" />
            <Stat value={`${child.lessonsDone}/${child.lessonsTotal}`} label="دروس اليوم" tone="coral" />
          </div>
        </div>

        <SectionHead title="وقت التعلّم" action={`${total} دقيقة هذا الأسبوع`} />
        <div className="card">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="font-display text-[26px] font-semibold leading-none">{total}</p>
              <p className="mt-1 text-[11px] text-outline">دقيقة · بمعدّل {Math.round(total / 7)} د/يوم</p>
            </div>
            <div className="text-left">
              <Sparkline data={child.weekMinutes} tone={child.id === "yassine" ? "#E05A47" : "#004352"} />
              <p className="mt-1 flex items-center justify-end gap-1 text-[10.5px] font-bold text-success">
                <Icon name="trending" size={12} />
                +18% عن الأسبوع الماضي
              </p>
            </div>
          </div>
          <WeekBars data={child.weekMinutes} tone={child.id === "yassine" ? "coral" : "brand"} />
        </div>

        <SectionHead title="المواد الدراسية" action="الكل" href="/parent/subjects" />
        <div className="card space-y-3.5">
          {child.subjectCards.map((s) => (
            <Link key={s.id} href={`/parent/subjects/${s.id}`} className="block">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[12.5px] font-bold">{s.name}</span>
                <span className="flex items-center gap-2 text-[11px]">
                  <span className={s.mark >= 15 ? "font-bold text-success" : s.mark >= 12 ? "font-bold text-muted" : "font-bold text-coral-deep"}>
                    {s.mark}/20
                  </span>
                  <span className="text-outline">{s.progress}%</span>
                </span>
              </div>
              <Progress value={s.progress} tone={s.mark >= 15 ? "success" : s.mark >= 12 ? "brand" : "coral"} height="h-1.5" />
            </Link>
          ))}
        </div>

        <SectionHead title="آخر الدروس" action="كل الدروس" href="/parent/lessons" />
        <Link href="/parent/lessons/fractions-add" className="pressable card block">
          <div className="flex items-center gap-3">
            <span className="icon-bubble h-11 w-11 bg-coral-soft text-coral-deep">
              <Icon name="play" size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[14px] font-semibold">الكسور: الجمع والطرح</p>
              <p className="meta mt-0.5">الرياضيات · آخر فتح أمس 19:40</p>
            </div>
            <span className="text-[11px] font-bold text-coral-deep">60%</span>
          </div>
          <Progress value={60} tone="coral" height="h-1.5" className="mt-3" />
        </Link>

        <SectionHead title="الأوسمة" action="الكل" href="/student/achievements" />
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {achievements
            .filter((a) => a.unlocked)
            .map((a) => (
              <div key={a.id} className="flex w-[112px] shrink-0 flex-col items-center rounded-xl border border-surface-high bg-white px-2 py-3 text-center">
                <span className={`icon-bubble h-10 w-10 ${toneStyles[a.tone].soft} ${toneStyles[a.tone].text}`}>
                  <Icon name={a.icon} size={19} />
                </span>
                <p className="mt-2 text-[11px] font-bold leading-4">{a.title}</p>
                <p className="mt-0.5 text-[9.5px] text-outline">{a.date}</p>
              </div>
            ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link href="/parent/reports" className="btn-primary">
            <Icon name="file" size={16} />
            التقرير الكامل
          </Link>
          <Link href="/parent/assistant" className="btn-secondary">
            <Icon name="message" size={16} />
            مراسلة الأستاذ
          </Link>
        </div>
      </main>
    </Screen>
  );
}
