import { WeekBars } from "@/components/charts";
import { Icon } from "@/components/icon";
import { PrintButton } from "@/components/print-button";
import { TopBar } from "@/components/top-bar";
import { Avatar, Badge, Progress, Screen, SectionHead, Stat } from "@/components/ui";
import { classes, students, teacher } from "@/lib/data";

const distribution = [
  { label: "16 – 20", value: 7, tone: "bg-success" },
  { label: "13 – 15", value: 9, tone: "bg-brand" },
  { label: "10 – 12", value: 5, tone: "bg-amber" },
  { label: "أقل من 10", value: 3, tone: "bg-coral" },
];

export default function TeacherReportsPage() {
  const top = [...students].sort((a, b) => b.mark - a.mark).slice(0, 3);

  return (
    <Screen>
      <TopBar title="تقارير الأقسام" sub={`${teacher.school} · الأسبوع 14`} back="/teacher" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <span className="chip shrink-0 bg-brand text-white">كل الأقسام</span>
          {classes.map((c) => (
            <span key={c.id} className="chip shrink-0 border border-surface-high bg-white text-muted">
              {c.name}
            </span>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat value="14.6" label="معدّل عام" tone="brand" icon="trending" />
          <Stat value="91%" label="حضور" tone="success" icon="check-circle" />
          <Stat value="76%" label="إتمام الواجبات" tone="amber" icon="list" />
        </div>

        <SectionHead title="توزيع النقط" action="القسم الثالث" />
        <div className="card">
          <div className="grid grid-cols-2 gap-3">
            {distribution.map((d) => (
              <div key={d.label}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 font-bold">
                    <span className={`h-2 w-2 rounded-full ${d.tone}`} />
                    {d.label}
                  </span>
                  <span className="text-outline">{d.value} ت</span>
                </div>
                <Progress value={(d.value / 24) * 100} tone={d.tone === "bg-success" ? "success" : d.tone === "bg-coral" ? "coral" : d.tone === "bg-amber" ? "amber" : "brand"} height="h-1.5" className="mt-1.5" />
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-md bg-surface-low px-3 py-2">
            <span className="text-[10.5px] text-muted">أعلى نقطة</span>
            <span className="text-[11px] font-bold">
              19/20 <span className="font-medium text-outline">· قسم الرابع ب</span>
            </span>
          </div>
        </div>

        <SectionHead title="تطوّر المعدّل" action="6 أسابيع" />
        <div className="card">
          <div className="flex items-end justify-between">
            <div>
              <p className="meta">هذا الأسبوع</p>
              <p className="mt-1 font-display text-[24px] font-semibold leading-none">14.6</p>
            </div>
            <Badge tone="success">
              <Icon name="trending" size={11} />
              +0.8
            </Badge>
          </div>
          <div className="mt-4">
            <WeekBars data={[12.8, 13.1, 12.9, 13.6, 14.0, 13.8, 14.6]} labels={["أ1", "أ2", "أ3", "أ4", "أ5", "أ6", "الآن"]} max={16} />
          </div>
        </div>

        <SectionHead title="الأوائل هذا الأسبوع" />
        <div className="card divide-y divide-surface-high p-0">
          {top.map((s, i) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${i === 0 ? "bg-amber-soft text-amber-deep" : "bg-surface-low text-outline"}`}>
                {i + 1}
              </span>
              <Avatar initial={s.initial} tone={i === 0 ? "amber" : "brand"} size="h-8 w-8 text-[12px]" />
              <p className="flex-1 text-[12.5px] font-bold">{s.name}</p>
              <span className="font-display text-[13px] font-semibold">{s.mark}/20</span>
              <Icon name="medal" size={16} className={i === 0 ? "text-amber" : "text-outline"} />
            </div>
          ))}
        </div>

        <SectionHead title="توصيات" />
        <div className="space-y-2">
          {[
            { icon: "target", text: "3 تلاميذ تحت 10/20 يقترح لهم مسار دعم فردي." },
            { icon: "users", text: "القسم الأول إعدادي ج يحتاج مراجعة الهندسة يوم الأربعاء." },
            { icon: "message", text: "إرسال ملاحظات أسبوعية إلى أولياء 8 تلاميذ." },
          ].map((r) => (
            <div key={r.text} className="flex items-start gap-2.5 rounded-lg border border-surface-high bg-white px-3.5 py-3">
              <Icon name={r.icon} size={16} className="mt-0.5 shrink-0 text-brand" />
              <p className="text-[11.5px] leading-5 text-muted">{r.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-2">
          <PrintButton label="تصدير تقرير القسم PDF" />
          <button type="button" className="btn-ghost w-full">
            <Icon name="send" size={16} />
            إرسال الملاحظات للأهل
          </button>
        </div>
      </main>
    </Screen>
  );
}
