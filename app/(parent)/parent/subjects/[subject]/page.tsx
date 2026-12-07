import Link from "next/link";
import { notFound } from "next/navigation";
import { Donut } from "@/components/charts";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, EmptyState, Progress, Screen, SectionHead, Stat, toneStyles } from "@/components/ui";
import { lessons, subjects } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return subjects.map(({ id }) => ({ subject: id }));
}

export default async function SubjectPage({ params }: { params: Promise<{ subject: string }> }) {
  const { subject } = await params;
  const s = subjects.find((x) => x.id === subject);
  if (!s) notFound();
  const subjectLessons = lessons.filter((l) => l.subjectId === s.id);

  return (
    <Screen>
      <TopBar title={s.name} sub={s.teacher} back="/parent/subjects" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className={`overflow-hidden rounded-xl ${toneStyles[s.tone].soft} p-4`}>
          <div className="flex items-start justify-between">
            <div>
              <span className={`icon-bubble h-12 w-12 bg-white/70 ${toneStyles[s.tone].text}`}>
                <Icon name={s.icon} size={23} />
              </span>
              <h2 className="mt-3 font-display text-[20px] font-semibold text-ink">{s.name}</h2>
              <p className="mt-1 text-[11.5px] text-muted">الثالث ابتدائي · الفصل الثاني</p>
            </div>
            <Donut value={s.progress} size={92} stroke={9} tone={s.tone === "brand" ? "#004352" : s.tone === "coral" ? "#E05A47" : s.tone === "amber" ? "#F59E0B" : "#146C43"} sub="إتقان" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-md bg-white/70 px-2 py-2 text-center">
              <p className="font-display text-[15px] font-semibold">{s.lessons}</p>
              <p className="text-[9.5px] text-muted">درساً</p>
            </div>
            <div className="rounded-md bg-white/70 px-2 py-2 text-center">
              <p className="font-display text-[15px] font-semibold">{s.mastered}</p>
              <p className="text-[9.5px] text-muted">مُتقَن</p>
            </div>
            <div className="rounded-md bg-white/70 px-2 py-2 text-center">
              <p className="font-display text-[15px] font-semibold">17</p>
              <p className="text-[9.5px] text-muted">المعدّل /20</p>
            </div>
          </div>
        </div>

        <SectionHead title="الوحدات والدروس" action={`${subjectLessons.length} مرئية`} />
        <div className="space-y-2.5">
          {subjectLessons.map((l) => (
            <Link key={l.id} href={`/parent/lessons/${l.id}`} className="pressable card flex items-center gap-3 p-3.5">
              <span className={`icon-bubble h-10 w-10 ${l.progress === 100 ? "bg-success-soft text-success" : toneStyles[s.tone].soft + " " + toneStyles[s.tone].text}`}>
                <Icon name={l.progress === 100 ? "check" : "play"} size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold leading-5">{l.title}</p>
                <p className="mt-0.5 text-[10.5px] text-outline">
                  {l.unit} · {l.duration} دقيقة
                </p>
                <Progress value={l.progress} tone={l.progress === 100 ? "success" : s.tone} height="h-1" className="mt-2" />
              </div>
              <Badge tone={l.progress === 100 ? "success" : l.progress > 0 ? "amber" : "brand"}>
                {l.progress === 100 ? "مكتمل" : l.progress > 0 ? "قيد الإنجاز" : "جديد"}
              </Badge>
            </Link>
          ))}
          {subjectLessons.length === 0 ? (
            <EmptyState icon="book" title="لا توجد دروس منشورة بعد" body="سيظهر هنا محتوى المادة فور نشره من طرف الأستاذ." />
          ) : null}
        </div>

        <SectionHead title="ملاحظات الأستاذ" />
        <div className="card">
          <p className="text-[12.5px] leading-6 text-muted">
            «ياسين يشارك بانتظام في الحصص. يحتاج إلى تمرين إضافي على توحيد المقامات قبل الاختبار.»
          </p>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[10.5px] text-outline">كريم المنصوري · قبل يومين</span>
            <Link href="/parent/assistant" className="link-more">
              ردّ
              <Icon name="arrow-left" size={13} />
            </Link>
          </div>
        </div>
      </main>
    </Screen>
  );
}
