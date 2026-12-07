import Link from "next/link";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { PublishedLessons } from "@/components/published-lessons";
import { lessons, subjects } from "@/lib/data";

export default function ParentLessonsPage() {
  return (
    <Screen>
      <TopBar title="دروس اليوم" sub="ياسين · الأحد ٦ دجنبر" back="/parent" action={<span className="chip bg-coral-soft text-coral-deep">3 / 4</span>} />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="meta">إنجاز اليوم</p>
              <p className="mt-1 font-display text-[24px] font-semibold leading-none">3 دروس من 4</p>
            </div>
            <span className="icon-bubble h-12 w-12 bg-success-soft text-success">
              <Icon name="check-circle" size={22} />
            </span>
          </div>
          <Progress value={75} tone="success" className="mt-3.5" />
          <p className="mt-2 text-[11px] text-muted">تبقّى درس واحد — 25 دقيقة تقريباً.</p>
        </div>

        <SectionHead title="مخطّط اليوم" />
        <div className="relative space-y-3 ps-5">
          <span className="absolute inset-y-2 right-[7px] w-px bg-surface-high" aria-hidden />
          {lessons.slice(0, 4).map((l, i) => {
            const s = subjects.find((x) => x.id === l.subjectId)!;
            const done = l.progress === 100;
            return (
              <div key={l.id} className="relative">
                <span
                  className={`absolute -right-[16px] top-5 h-3 w-3 rounded-full border-2 border-surface ${
                    done ? "bg-success" : i === 0 ? "bg-coral" : "bg-surface-high"
                  }`}
                  aria-hidden
                />
                <Link href={`/parent/lessons/${l.id}`} className="pressable card block p-3.5">
                  <div className="flex items-center gap-3">
                    <span className={`icon-bubble h-10 w-10 ${toneStyles[s.tone].soft} ${toneStyles[s.tone].text}`}>
                      <Icon name={s.icon} size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold leading-5">{l.title}</p>
                      <p className="mt-0.5 text-[10.5px] text-outline">
                        {s.name} · {l.duration} دقيقة · {["08:30", "10:00", "11:30", "14:00"][i]}
                      </p>
                    </div>
                    <Badge tone={done ? "success" : l.progress > 0 ? "coral" : "brand"}>
                      {done ? "مكتمل" : l.progress > 0 ? `${l.progress}%` : "لم يبدأ"}
                    </Badge>
                  </div>
                  {l.progress > 0 && l.progress < 100 ? (
                    <Progress value={l.progress} tone="coral" height="h-1.5" className="mt-3" />
                  ) : null}
                </Link>
              </div>
            );
          })}
        </div>

        <PublishedLessons audience="parent" />

        <SectionHead title="غداً" />
        <div className="card flex items-center gap-3">
          <span className="icon-bubble h-10 w-10 bg-brand-soft text-brand">
            <Icon name="calendar" size={18} />
          </span>
          <div className="flex-1">
            <p className="text-[13px] font-bold">اللغة العربية: حكاية الجبل الأخضر</p>
            <p className="mt-0.5 text-[10.5px] text-outline">08:30 · قراءة وتحليل · 22 دقيقة</p>
          </div>
          <Icon name="chevron-left" size={17} className="text-outline" />
        </div>

        <div className="mt-4 rounded-xl bg-brand-soft px-4 py-3.5">
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-brand">
            <Icon name="lightbulb" size={15} />
            نصيحة رفيق
          </p>
          <p className="mt-1 text-[11.5px] leading-6 text-muted">
            اسأل ياسين أن يشرح لك درس الكسور بصوته. الشرح بصوت عالٍ يثبّت الفهم أكثر من إعادة القراءة.
          </p>
        </div>
      </main>
    </Screen>
  );
}
