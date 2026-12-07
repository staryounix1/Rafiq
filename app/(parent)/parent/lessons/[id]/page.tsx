import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { lessons, subjects } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map(({ id }) => ({ id }));
}

export default async function ParentLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) notFound();
  const s = subjects.find((x) => x.id === lesson.subjectId)!;

  return (
    <Screen>
      <TopBar title={lesson.title} sub={`${s.name} · ${lesson.duration} دقيقة`} back="/parent/lessons" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className={`rounded-xl ${toneStyles[s.tone].soft} p-4`}>
          <div className="flex items-center justify-between">
            <Badge tone={lesson.progress === 100 ? "success" : "coral"}>
              {lesson.progress === 100 ? "مكتمل" : `قيد الإنجاز · ${lesson.progress}%`}
            </Badge>
            <span className={`flex items-center gap-1.5 text-[11px] font-bold ${toneStyles[s.tone].text}`}>
              <Icon name={s.icon} size={14} />
              {lesson.unit}
            </span>
          </div>
          <h2 className="mt-2.5 font-display text-[21px] font-semibold leading-snug">{lesson.title}</h2>
          <Progress value={lesson.progress} tone={lesson.progress === 100 ? "success" : s.tone} className="mt-3.5" />
          <div className="mt-3 flex items-center justify-between text-[10.5px] text-muted">
            <span>آخر نشاط: أمس 19:40</span>
            <span>{lesson.progress}% من الدرس</span>
          </div>
        </div>

        <SectionHead title="أهداف الدرس" />
        <div className="card space-y-2.5">
          {lesson.objectives.map((o) => (
            <div key={o} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                <Icon name="check" size={12} />
              </span>
              <p className="text-[12.5px] leading-6 text-muted">{o}</p>
            </div>
          ))}
        </div>

        <SectionHead title="محتوى الدرس" />
        <div className="space-y-2.5">
          {lesson.sections.map((sec, i) => (
            <div key={sec.heading} className="card">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-soft font-display text-[11px] font-bold text-brand">
                  {i + 1}
                </span>
                <p className="text-[13px] font-bold">{sec.heading}</p>
              </div>
              <p className="mt-2 text-[12.5px] leading-7 text-muted">{sec.body}</p>
            </div>
          ))}
        </div>

        <SectionHead title="نقاط يجب تذكّرها" />
        <div className="rounded-xl bg-amber-soft/70 p-4">
          <ul className="space-y-2">
            {lesson.keyPoints.map((k) => (
              <li key={k} className="flex items-start gap-2 text-[12px] font-medium leading-6 text-amber-ink">
                <Icon name="star" size={14} className="mt-1 shrink-0" />
                {k}
              </li>
            ))}
          </ul>
        </div>

        <SectionHead title="الاختبار القصير" />
        <div className="card flex items-center gap-3">
          <span className="icon-bubble h-11 w-11 bg-surface-mid text-outline">
            <Icon name="clipboard" size={19} />
          </span>
          <div className="flex-1">
            <p className="text-[13px] font-bold">4 أسئلة · 5 دقائق</p>
            <p className="mt-0.5 text-[10.5px] text-outline">لم يُنجز بعد — متاح بعد إكمال الدرس.</p>
          </div>
          <Badge tone="amber">معلّق</Badge>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link href={`/student/lessons/${lesson.id}`} className="btn-primary">
            <Icon name="eye" size={16} />
            عرض كتلميذ
          </Link>
          <Link href="/parent/assistant" className="btn-secondary">
            <Icon name="message" size={16} />
            سؤال الأستاذ
          </Link>
        </div>
      </main>
    </Screen>
  );
}
