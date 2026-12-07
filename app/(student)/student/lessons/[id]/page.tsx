import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, Progress, Screen, toneStyles } from "@/components/ui";
import { lessons, subjects } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map(({ id }) => ({ id }));
}

export default async function StudentLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) notFound();
  const s = subjects.find((x) => x.id === lesson.subjectId)!;
  const hasQuiz = lesson.id === "fractions-add";

  return (
    <Screen>
      <TopBar title={lesson.title} sub={s.name} back="/student/lessons" action={<span className="chip bg-coral-soft text-coral-deep"><Icon name="flame" size={11} /> +50</span>} />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className={`relative overflow-hidden rounded-xl ${toneStyles[s.tone].soft} p-4`}>
          <div className="flex items-center gap-3">
            <span className={`flex h-14 w-14 items-center justify-center rounded-[18px] bg-white/70 ${toneStyles[s.tone].text}`}>
              <Icon name={s.icon} size={28} />
            </span>
            <div className="flex-1">
              <Badge tone={lesson.progress === 100 ? "success" : "coral"}>
                {lesson.progress === 100 ? "أكملته!" : `لديك ${lesson.progress}%`}
              </Badge>
              <p className="mt-1.5 text-[10.5px] font-bold text-muted">{lesson.unit}</p>
            </div>
          </div>
          <p className="mt-3 text-[12.5px] leading-6 text-muted">
            في هذا الدرس ستتعلّم كيف تجمع وتطرح الكسور، بمثال بسيط ورسم يساعدك على التخيّل.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Progress value={lesson.progress} tone={lesson.progress === 100 ? "success" : s.tone} />
            <span className="text-[10px] font-bold text-outline">{lesson.progress}%</span>
          </div>
        </div>

        <h2 className="mt-5 flex items-center gap-2 font-display text-[17px] font-semibold">
          <Icon name="target" size={18} className="text-coral" />
          ماذا ستتعلّم؟
        </h2>
        <div className="mt-2 space-y-2">
          {lesson.objectives.map((o, i) => (
            <div key={o} className="flex items-start gap-2.5 rounded-lg border border-surface-high bg-white px-3 py-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-coral-soft text-[10px] font-bold text-coral-deep">
                {i + 1}
              </span>
              <p className="text-[12px] leading-6 text-muted">{o}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-5 flex items-center gap-2 font-display text-[17px] font-semibold">
          <Icon name="book-open" size={18} className="text-coral" />
          الشرح خطوة بخطوة
        </h2>
        <div className="mt-2 space-y-2.5">
          {lesson.sections.map((sec) => (
            <div key={sec.heading} className="card">
              <p className="text-[13px] font-bold">{sec.heading}</p>
              <p className="mt-1.5 text-[12.5px] leading-7 text-muted">{sec.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-xl border-2 border-dashed border-amber/40 bg-amber-soft/50 p-4 text-center">
          <p className="text-[11px] font-bold text-amber-deep">تخيّل معي</p>
          <div className="mt-2 flex items-center justify-center gap-1" aria-hidden>
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className={`h-6 w-6 rounded-[6px] ${i < 5 ? "bg-coral" : "bg-white"} border border-white/60`} />
            ))}
          </div>
          <p className="mt-2 font-display text-[15px] font-semibold text-amber-ink">5 قطع من 8 = ٥/٨</p>
        </div>

        <h2 className="mt-5 flex items-center gap-2 font-display text-[17px] font-semibold">
          <Icon name="lightbulb" size={18} className="text-amber" />
          تذكّر
        </h2>
        <ul className="mt-2 space-y-1.5">
          {lesson.keyPoints.map((k) => (
            <li key={k} className="flex items-start gap-2 text-[12px] leading-6 text-muted">
              <Icon name="check-circle" size={15} className="mt-1 shrink-0 text-success" />
              {k}
            </li>
          ))}
        </ul>

        <div className="mt-5 rounded-xl bg-brand p-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
              <Icon name="zap" size={22} className="text-amber" />
            </span>
            <div className="flex-1">
              <p className="font-display text-[14px] font-semibold">جاهز للتحدّي؟</p>
              <p className="mt-0.5 text-[10.5px] text-white/80">4 أسئلة · 50 نقطة · شارة بطل الكسور</p>
            </div>
          </div>
          {hasQuiz ? (
            <Link href={`/student/quiz/${lesson.id}`} className="btn-coral mt-3 w-full">
              <Icon name="play" size={16} />
              ابدأ الاختبار
            </Link>
          ) : (
            <p className="mt-3 rounded-md bg-white/10 px-3 py-2 text-center text-[11px] text-white/82">
              اختبار هذا الدرس يُفتح بعد الشرح الكامل.
            </p>
          )}
        </div>
      </main>
    </Screen>
  );
}
