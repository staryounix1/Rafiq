import Link from "next/link";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { classes } from "@/lib/data";

export default function TeacherClassesPage() {
  return (
    <Screen>
      <TopBar
        title="أقسامي"
        sub="الفصل الدراسي الأول · 2026/2027"
        back="/teacher"
        action={
          <Link href="/teacher/reports" aria-label="إحصاءات" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Icon name="chart" size={18} />
          </Link>
        }
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="relative">
          <Icon name="search" size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline" />
          <input placeholder="ابحث عن قسم أو تلميذ…" aria-label="بحث" className="field pr-10" />
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar">
          <span className="chip shrink-0 bg-brand text-white">كل الأقسام · 3</span>
          <span className="chip shrink-0 border border-surface-high bg-white text-muted">ابتدائي · 2</span>
          <span className="chip shrink-0 border border-surface-high bg-white text-muted">إعدادي · 1</span>
        </div>

        <div className="mt-4 space-y-3">
          {classes.map((c) => (
            <div key={c.id} className="card">
              <div className="flex items-start gap-3">
                <span className={`icon-bubble h-11 w-11 ${toneStyles[c.tone].soft} ${toneStyles[c.tone].text}`}>
                  <Icon name="school" size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[15px] font-semibold">{c.name}</p>
                  <p className="meta mt-0.5">{c.students} تلميذاً · {c.room}</p>
                </div>
                <Badge tone={c.attendance >= 90 ? "success" : "amber"}>حضور {c.attendance}%</Badge>
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-surface-low py-2 text-center">
                  <p className="font-display text-[15px] font-semibold">{c.average}</p>
                  <p className="text-[9.5px] text-outline">المعدّل /20</p>
                </div>
                <div className="rounded-lg bg-surface-low py-2 text-center">
                  <p className="font-display text-[15px] font-semibold">12</p>
                  <p className="text-[9.5px] text-outline">بحاجة لتقييم</p>
                </div>
                <div className="rounded-lg bg-surface-low py-2 text-center">
                  <p className="font-display text-[13px] font-semibold">{c.next.split(" ")[0]}</p>
                  <p className="text-[9.5px] text-outline">{c.next.split(" ").slice(1).join(" ")}</p>
                </div>
              </div>

              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[10px] text-outline">
                  <span>إتمام المقرّر</span>
                  <span>{c.average >= 15 ? "82%" : c.average >= 14 ? "71%" : "64%"}</span>
                </div>
                <Progress value={c.average >= 15 ? 82 : c.average >= 14 ? 71 : 64} tone={c.tone} height="h-1.5" />
              </div>

              <div className="mt-3 flex gap-2">
                <Link href={`/teacher/classes/${c.id}`} className="btn-secondary btn-sm flex-1">
                  <Icon name="users" size={14} />
                  التلاميذ
                </Link>
                <Link href="/teacher/evaluate" className="btn-primary btn-sm flex-1">
                  <Icon name="clipboard" size={14} />
                  تقييم
                </Link>
              </div>
            </div>
          ))}
        </div>

        <SectionHead title="إحصاء سريع" />
        <div className="rounded-xl bg-brand p-4 text-white">
          <p className="text-[11px] text-white/80">مجموع تلاميذي</p>
          <p className="mt-1 font-display text-[26px] font-semibold leading-none">74 تلميذاً</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[10.5px]">
            <div className="rounded-md bg-white/10 px-2.5 py-2">
              <p className="font-bold">24</p>
              <p className="text-white/78">تلميذ متفوق</p>
            </div>
            <div className="rounded-md bg-white/10 px-2.5 py-2">
              <p className="font-bold">9</p>
              <p className="text-white/78">يحتاج دعماً</p>
            </div>
          </div>
        </div>
      </main>
    </Screen>
  );
}
