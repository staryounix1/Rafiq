import Link from "next/link";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { AccountFirstName } from "@/components/platform/account-name";
import { Avatar, Badge, Progress, Screen, SectionHead, Stat, toneStyles } from "@/components/ui";
import { classes, schedule, students, teacher } from "@/lib/data";

export default function TeacherHome() {
  const next = schedule[0].sessions[0];
  const support = students.filter((s) => s.status === "support");

  return (
    <Screen>
      <section className="relative overflow-hidden rounded-b-[30px] bg-brand px-5 pb-20 pt-5 text-white sm:px-7 sm:pt-6 lg:pb-24">
        <div className="pointer-events-none absolute -left-12 -top-16 h-48 w-48 rounded-full bg-white/[0.06]" />
        <div className="relative flex items-center justify-between">
          <Wordmark tone="light" />
          <div className="flex items-center gap-2">
            <Link
              href="/teacher/reports"
              aria-label="التقارير"
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/20 transition hover:bg-white/10"
            >
              <Icon name="bell" size={18} />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border border-brand bg-amber" />
            </Link>
            <Avatar initial={teacher.initial} tone="amber" size="h-11 w-11 text-[15px]" />
          </div>
        </div>
        <p className="relative mt-7 text-[12px] font-medium text-white/80">الأحد، ٦ دجنبر · الأسبوع 14</p>
        <h1 className="relative mt-1 font-display text-[24px] font-semibold leading-snug sm:text-[27px]">
          صباح الخير، الأستاذ <AccountFirstName fallback={teacher.name.split(" ")[0]} />
        </h1>
        <p className="relative mt-2 text-[12.5px] leading-6 text-white/82 sm:max-w-[420px] sm:text-[13.5px]">
          لديك 3 حصص اليوم، و12 تقييماً في انتظار الإتمام.
        </p>
      </section>

      <main className="relative z-10 -mt-14 flex-1 px-5 pb-8 sm:px-6 lg:px-7">
        <div className="card animate-rise">
          <div className="flex items-center justify-between">
            <Badge tone="coral">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-coral" />
              الحصة القادمة
            </Badge>
            <span className="flex items-center gap-1 text-[11px] font-bold text-outline">
              <Icon name="clock" size={12} />
              بعد 25 دقيقة
            </span>
          </div>
          <div className="mt-3 flex items-start gap-3">
            <div className="rounded-lg bg-brand px-2.5 py-2 text-center text-white">
              <p className="font-display text-[15px] font-semibold leading-none">10:30</p>
              <p className="mt-1 text-[8.5px] text-white/80">60 د</p>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] font-semibold">{next.title}</p>
              <p className="meta mt-0.5">{classes[0].name} · {next.room} · 24 تلميذاً</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href="/teacher/classes/c3a" className="btn-secondary btn-sm">
              <Icon name="users" size={14} />
              قائمة القسم
            </Link>
            <Link href="/teacher/evaluate" className="btn-primary btn-sm">
              <Icon name="clipboard" size={14} />
              بدء التقييم
            </Link>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat value={`${teacher.classes}`} label="أقسام" tone="brand" icon="school" />
          <Stat value={`${teacher.students}`} label="تلميذاً" tone="coral" icon="users" />
          <Stat value="14.6" label="معدل عام /20" tone="success" icon="trending" />
        </div>

        <SectionHead title="الأقسام" action="إدارة" href="/teacher/classes" />
        <div className="space-y-2.5">
          {classes.map((c) => (
            <Link key={c.id} href={`/teacher/classes/${c.id}`} className="pressable card flex items-center gap-3 p-3.5">
              <span className={`icon-bubble h-10 w-10 ${toneStyles[c.tone].soft} ${toneStyles[c.tone].text}`}>
                <Icon name="school" size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold">{c.name}</p>
                <p className="mt-0.5 text-[10.5px] text-outline">
                  {c.students} تلميذاً · {c.room} · الحصة القادمة {c.next}
                </p>
              </div>
              <div className="text-left">
                <p className="font-display text-[14px] font-semibold">{c.average}</p>
                <p className="text-[9px] text-outline">المعدّل</p>
              </div>
              <Icon name="chevron-left" size={15} className="text-outline" />
            </Link>
          ))}
        </div>

        <SectionHead title="تلاميذ يحتاجون دعماً" action="التقييم" href="/teacher/evaluate" />
        <div className="card divide-y divide-surface-high p-0">
          {support.map((s) => (
            <Link key={s.id} href="/teacher/classes/c3a" className="flex items-center gap-3 px-4 py-3">
              <Avatar initial={s.initial} tone="coral" size="h-9 w-9 text-[13px]" />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-bold">{s.name}</p>
                <p className="text-[10px] text-outline">آخر نشاط {s.lastActive} · علامة {s.mark}/20</p>
              </div>
              <Badge tone="coral">دعم</Badge>
            </Link>
          ))}
        </div>

        <SectionHead title="مهام اليوم" />
        <div className="card space-y-3">
          {[
            { title: "تسجيل غياب القسم الثالث", done: true, icon: "check" },
            { title: "تقييم درس الكسور (24 تلميذاً)", done: false, icon: "clipboard" },
            { title: "الرد على رسالة والدة ياسين", done: false, icon: "message" },
          ].map((t) => (
            <div key={t.title} className="flex items-center gap-3">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${t.done ? "border-success bg-success text-white" : "border-line text-transparent"}`}>
                <Icon name="check" size={11} />
              </span>
              <span className={`flex-1 text-[12px] ${t.done ? "text-outline line-through" : "font-medium"}`}>{t.title}</span>
              <Icon name={t.icon} size={14} className="text-outline" />
            </div>
          ))}
          <div className="rounded-md bg-surface-low px-3 py-2">
            <div className="mb-1.5 flex justify-between text-[10px] font-bold text-muted">
              <span>تقدّم تقييم اليوم</span>
              <span>4 / 16</span>
            </div>
            <Progress value={25} tone="brand" height="h-1.5" />
          </div>
        </div>
      </main>
    </Screen>
  );
}
