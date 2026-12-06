import { WeekBars, Donut } from "@/components/charts";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { children, subjects } from "@/lib/data";

const days = ["س", "ح", "ن", "ث", "ر", "خ", "ج"];

export default function ParentProgressPage() {
  const child = children[0];
  const total = child.weekMinutes.reduce((a, b) => a + b, 0);

  return (
    <Screen>
      <TopBar title="تقدّم ياسين" sub="آخر تحديث: اليوم 09:15" back="/parent" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="card">
          <div className="flex items-end justify-between">
            <div>
              <p className="meta">وقت التعلّم هذا الأسبوع</p>
              <p className="mt-1 font-display text-[28px] font-semibold leading-none">
                {total} <span className="text-[13px] font-medium text-outline">دقيقة</span>
              </p>
              <p className="mt-1.5 flex items-center gap-1 text-[10.5px] font-bold text-success">
                <Icon name="trending" size={12} />
                +18% مقارنة بالأسبوع الماضي
              </p>
            </div>
            <Donut value={64} size={86} stroke={9} label="64%" sub="الهدف" />
          </div>
          <div className="mt-4">
            <WeekBars data={child.weekMinutes} tone="coral" />
          </div>
          <div className="mt-3 flex items-center justify-between rounded-md bg-surface-low px-3 py-2 text-[10.5px] text-muted">
            <span>الهدف اليومي: 30 دقيقة</span>
            <span className="font-bold text-success">تحقّق في 5 أيام من 7</span>
          </div>
        </div>

        <SectionHead title="الإتقان حسب المادة" action="كل المواد" href="/parent/subjects" />
        <div className="card space-y-4">
          {subjects.map((s) => (
            <div key={s.id}>
              <div className="mb-1.5 flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 font-bold">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-md ${toneStyles[s.tone].soft} ${toneStyles[s.tone].text}`}>
                    <Icon name={s.icon} size={13} />
                  </span>
                  {s.name}
                </span>
                <span className="text-[11px] font-bold text-muted">{s.mastered}/{s.lessons} مُتقَن</span>
              </div>
              <Progress value={s.progress} tone={s.tone} height="h-1.5" />
            </div>
          ))}
        </div>

        <SectionHead title="سلسلة المثابرة" />
        <div className="card">
          <div className="flex items-center gap-3">
            <span className="icon-bubble h-12 w-12 bg-amber-soft text-amber-deep">
              <Icon name="flame" size={22} />
            </span>
            <div className="flex-1">
              <p className="font-display text-[18px] font-semibold">6 أيام متتالية</p>
              <p className="meta">أفضل سلسلة لك: 12 يوماً</p>
            </div>
            <span className="chip bg-amber-soft text-amber-deep">+50 نقطة</span>
          </div>
          <div className="mt-4 flex justify-between">
            {days.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <span className={`flex h-8 w-8 items-center justify-center rounded-full ${i < 6 ? "bg-brand text-white" : "border border-dashed border-line text-outline"}`}>
                  <Icon name={i < 6 ? "check" : "clock"} size={14} />
                </span>
                <span className="text-[10px] font-bold text-outline">{d}</span>
              </div>
            ))}
          </div>
        </div>

        <SectionHead title="محطات قريبة" />
        <div className="space-y-2.5">
          {[
            { title: "اختبار الرياضيات", date: "الخميس 11 دجنبر", icon: "clipboard", tone: "coral" as const },
            { title: "تسليم مشروع العلوم", date: "الجمعة 12 دجنبر", icon: "flask", tone: "success" as const },
            { title: "قراءة قصة جديدة", date: "الأسبوع القادم", icon: "book", tone: "amber" as const },
          ].map((m) => (
            <div key={m.title} className="flex items-center gap-3 rounded-lg border border-surface-high bg-white px-3.5 py-3">
              <span className={`icon-bubble h-9 w-9 ${toneStyles[m.tone].soft} ${toneStyles[m.tone].text}`}>
                <Icon name={m.icon} size={16} />
              </span>
              <div className="flex-1">
                <p className="text-[12.5px] font-bold">{m.title}</p>
                <p className="text-[10.5px] text-outline">{m.date}</p>
              </div>
              <Icon name="chevron-left" size={16} className="text-outline" />
            </div>
          ))}
        </div>
      </main>
    </Screen>
  );
}
