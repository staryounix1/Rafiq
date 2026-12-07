import Link from "next/link";
import { notFound } from "next/navigation";
import { Donut } from "@/components/charts";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Avatar, Badge, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { classes, students } from "@/lib/data";

const statusLabel = {
  excellent: { label: "متفوّق", tone: "success" as const },
  steady: { label: "منتظم", tone: "brand" as const },
  support: { label: "دعم", tone: "coral" as const },
};

export const dynamicParams = false;

export function generateStaticParams() {
  return classes.map(({ id }) => ({ id }));
}

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cls = classes.find((c) => c.id === id);
  if (!cls) notFound();
  const roster = students.filter((s) => s.classId === id);
  const avgAttendance = cls.attendance;

  return (
    <Screen>
      <TopBar
        title={cls.name}
        sub={`${cls.students} تلميذاً · ${cls.room}`}
        back="/teacher/classes"
        action={<Link href="/teacher/evaluate" className="btn-primary btn-sm">تقييم</Link>}
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className={`rounded-xl ${toneStyles[cls.tone].soft} p-4`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-muted">معدّل القسم</p>
              <p className="mt-1 font-display text-[28px] font-semibold leading-none">
                {cls.average}
                <span className="text-[12px] font-medium text-outline"> /20</span>
              </p>
              <p className="mt-1.5 flex items-center gap-1 text-[10.5px] font-bold text-success">
                <Icon name="trending" size={12} />
                +0.6 عن الشهر الماضي
              </p>
            </div>
            <Donut value={avgAttendance} size={88} stroke={9} tone={cls.tone === "brand" ? "#004352" : cls.tone === "coral" ? "#E05A47" : "#F59E0B"} sub="حضور" />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-md bg-white/70 px-2 py-2 text-center">
              <p className="font-display text-[14px] font-semibold">18</p>
              <p className="text-[9px] text-outline">منتظم</p>
            </div>
            <div className="rounded-md bg-white/70 px-2 py-2 text-center">
              <p className="font-display text-[14px] font-semibold">4</p>
              <p className="text-[9px] text-outline">دعم</p>
            </div>
            <div className="rounded-md bg-white/70 px-2 py-2 text-center">
              <p className="font-display text-[14px] font-semibold">6</p>
              <p className="text-[9px] text-outline">غياب اليوم</p>
            </div>
          </div>
        </div>

        <SectionHead title="مستوى الإتقان" />
        <div className="card space-y-3">
          {[
            { name: "الكسور", value: 76, tone: "brand" as const },
            { name: "الأعداد العشرية", value: 62, tone: "coral" as const },
            { name: "الهندسة", value: 48, tone: "amber" as const },
          ].map((k) => (
            <div key={k.name}>
              <div className="mb-1.5 flex justify-between text-[11.5px]">
                <span className="font-bold">{k.name}</span>
                <span className="text-outline">{k.value}%</span>
              </div>
              <Progress value={k.value} tone={k.tone} height="h-1.5" />
            </div>
          ))}
        </div>

        <SectionHead title="قائمة التلاميذ" action={`${roster.length} مرئي`} />
        <div className="card divide-y divide-surface-high p-0">
          {roster.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-3.5 py-3">
              <Avatar initial={s.initial} tone={s.status === "support" ? "coral" : s.status === "excellent" ? "success" : "brand"} size="h-9 w-9 text-[13px]" />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-bold">{s.name}</p>
                <p className="text-[10px] text-outline">آخر نشاط {s.lastActive}</p>
              </div>
              <span className="font-display text-[13px] font-semibold">{s.mark}<span className="text-[9px] text-outline">/20</span></span>
              <Badge tone={statusLabel[s.status].tone}>{statusLabel[s.status].label}</Badge>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-amber/25 bg-amber-soft/60 p-4">
          <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-amber-ink">
            <Icon name="lightbulb" size={15} />
            توصية رفيق
          </p>
          <p className="mt-1 text-[11.5px] leading-6 text-amber-ink/85">
            مستوى «الهندسة» هو الأدنى في القسم. يمكنك جدولة حصة دعم يوم الأربعاء وربطها بتمارين تفاعلية.
          </p>
          <button type="button" className="btn-soft btn-sm mt-2.5 bg-white text-amber-ink">
            <Icon name="calendar" size={14} />
            جدولة حصة دعم
          </button>
        </div>
      </main>
    </Screen>
  );
}
