import Link from "next/link";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Avatar, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { achievements, children } from "@/lib/data";

export default function AchievementsPage() {
  const child = children[0];
  const unlocked = achievements.filter((a) => a.unlocked).length;

  return (
    <Screen>
      <TopBar title="إنجازاتي" sub={`${unlocked} من ${achievements.length} أوسمة`} back="/student" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="relative overflow-hidden rounded-xl bg-brand p-4 text-white">
          <div className="pointer-events-none absolute -left-8 -top-10 h-32 w-32 rounded-full bg-white/[0.07]" />
          <div className="flex items-center gap-3">
            <Avatar initial={child.initial} tone="coral" size="h-14 w-14 text-[20px]" />
            <div className="flex-1">
              <p className="text-[11px] text-white/80">المستوى 4</p>
              <p className="font-display text-[19px] font-semibold">مستكشف الكسور</p>
            </div>
            <div className="rounded-lg bg-white/10 px-3 py-2 text-center">
              <p className="font-display text-[16px] font-semibold">{child.points}</p>
              <p className="text-[9px] text-white/80">نقطة</p>
            </div>
          </div>
          <div className="mt-3.5">
            <div className="mb-1.5 flex justify-between text-[10px] text-white/80">
              <span>إلى المستوى 5</span>
              <span>240 / 500</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/15">
              <div className="h-full w-[48%] rounded-full bg-amber" />
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <div className="flex flex-1 items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-2 text-[10.5px]">
              <Icon name="flame" size={14} className="text-amber" />
              {child.streak} أيام متتالية
            </div>
            <div className="flex flex-1 items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-2 text-[10.5px]">
              <Icon name="trophy" size={14} className="text-amber" />
              المرتبة 3 في القسم
            </div>
          </div>
        </div>

        <SectionHead title="الأوسمة" action={`${unlocked} مفتوحة`} />
        <div className="grid grid-cols-2 gap-2.5">
          {achievements.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-3.5 text-center ${a.unlocked ? "border-surface-high bg-white" : "border-dashed border-line bg-surface-low/60"}`}
            >
              <span
                className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
                  a.unlocked ? `${toneStyles[a.tone].soft} ${toneStyles[a.tone].text}` : "bg-surface-high text-outline"
                }`}
              >
                <Icon name={a.unlocked ? a.icon : "lock"} size={26} />
              </span>
              <p className={`mt-2 text-[12px] font-bold leading-5 ${a.unlocked ? "" : "text-outline"}`}>{a.title}</p>
              <p className="mt-1 text-[9.5px] leading-4 text-outline">{a.desc}</p>
              <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${a.unlocked ? "bg-success-soft text-success" : "bg-surface-high text-outline"}`}>
                {a.unlocked ? "مفتوح" : a.date}
              </span>
            </div>
          ))}
        </div>

        <SectionHead title="تحديات هذا الأسبوع" />
        <div className="card space-y-3.5">
          {[
            { title: "أكمِل 4 دروس", now: 3, total: 4, tone: "coral" as const, icon: "book-open" },
            { title: "اجمع 200 نقطة", now: 150, total: 200, tone: "brand" as const, icon: "star" },
            { title: "سلسلة 7 أيام", now: 6, total: 7, tone: "amber" as const, icon: "flame" },
          ].map((t) => (
            <div key={t.title}>
              <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                <span className="flex items-center gap-1.5 font-bold">
                  <Icon name={t.icon} size={14} className={toneStyles[t.tone].text} />
                  {t.title}
                </span>
                <span className="text-[10px] text-outline">
                  {t.now}/{t.total}
                </span>
              </div>
              <Progress value={(t.now / t.total) * 100} tone={t.tone} height="h-1.5" />
            </div>
          ))}
        </div>

        <Link href="/student/lessons" className="btn-coral mt-4 w-full">
          <Icon name="play" size={16} />
          أكمل درساً الآن
        </Link>
      </main>
    </Screen>
  );
}
