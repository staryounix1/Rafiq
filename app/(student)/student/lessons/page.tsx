import Link from "next/link";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, Progress, Screen, toneStyles } from "@/components/ui";
import { PublishedLessons } from "@/components/published-lessons";
import { StudentCatalog } from "@/components/platform/student-catalog";
import { lessons, subjects } from "@/lib/data";

export default function StudentLessonsPage() {
  return (
    <Screen>
      <TopBar title="دروسي" sub="الثالث ابتدائي · 6 مواد" back="/student" action={<span className="chip bg-amber-soft text-amber-deep"><Icon name="flame" size={11} /> 6</span>} />
      <main className="flex-1 px-5 pb-8 pt-4">
        <StudentCatalog />

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="chip shrink-0 bg-brand text-white">كل المواد</span>
          {subjects.slice(0, 4).map((s) => (
            <span key={s.id} className="chip shrink-0 border border-surface-high bg-white text-muted">
              {s.name}
            </span>
          ))}
        </div>

        <div className="mt-4 space-y-2.5">
          {lessons.map((l) => {
            const s = subjects.find((x) => x.id === l.subjectId)!;
            const hasQuiz = l.id === "fractions-add";
            return (
              <div key={l.id} className="card p-3.5">
                <Link href={`/student/lessons/${l.id}`} className="flex items-center gap-3">
                  <span className={`icon-bubble h-12 w-12 rounded-[16px] ${toneStyles[s.tone].soft} ${toneStyles[s.tone].text}`}>
                    <Icon name={s.icon} size={22} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[14px] font-semibold leading-5">{l.title}</p>
                    <p className="mt-0.5 text-[10.5px] text-outline">
                      {s.name} · {l.duration} دقيقة
                    </p>
                  </div>
                  <Badge tone={l.progress === 100 ? "success" : l.progress > 0 ? "coral" : "brand"}>
                    {l.progress === 100 ? "مكتمل" : l.progress > 0 ? "أكمل" : "جديد"}
                  </Badge>
                </Link>
                <div className="mt-2.5 flex items-center gap-2">
                  <Progress value={l.progress} tone={l.progress === 100 ? "success" : s.tone} height="h-1.5" />
                  <span className="w-8 text-left text-[9.5px] font-bold text-outline">{l.progress}%</span>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <Link href={`/student/lessons/${l.id}`} className="btn-soft btn-sm flex-1">
                    <Icon name={l.progress === 0 ? "play" : l.progress === 100 ? "eye" : "play"} size={13} />
                    {l.progress === 100 ? "مراجعة" : "متابعة"}
                  </Link>
                  {hasQuiz ? (
                    <Link href={`/student/quiz/${l.id}`} className="btn-coral btn-sm flex-1">
                      <Icon name="zap" size={13} />
                      التحدّي
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <PublishedLessons audience="student" />

        <div className="mt-4 rounded-xl bg-brand-soft p-4">
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-brand">
            <Icon name="sparkles" size={15} />
            درس جديد قادم
          </p>
          <p className="mt-1 text-[11.5px] leading-6 text-muted">
            «مقارنة الكسور» متاح غداً. أكمِل درس اليوم لتحصل عليه قبل الجميع.
          </p>
        </div>
      </main>
    </Screen>
  );
}
