import Link from "next/link";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { Avatar, Badge, Progress, Screen, SectionHead, Stat, toneStyles } from "@/components/ui";
import { children, subjects } from "@/lib/data";

export default function ParentHome() {
  const yassine = children[0];

  return (
    <Screen>
      <section className="relative overflow-hidden rounded-b-[30px] bg-brand px-5 pb-20 pt-5 text-white">
        <div className="pointer-events-none absolute -left-14 -top-16 h-52 w-52 rounded-full bg-white/[0.06]" />
        <div className="relative flex items-center justify-between">
          <Wordmark tone="light" />
          <div className="flex items-center gap-2">
            <Link
              href="/parent/notifications"
              aria-label="الإشعارات"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white/90 transition hover:bg-white/10"
            >
              <Icon name="bell" size={19} />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border border-brand bg-amber" />
            </Link>
            <Link href="/parent/settings" aria-label="الإعدادات" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white/90 transition hover:bg-white/10">
              <Icon name="settings" size={18} />
            </Link>
          </div>
        </div>

        <p className="relative mt-7 text-[12px] font-medium text-white/80">الأحد، ٦ دجنبر</p>
        <h1 className="relative mt-1 font-display text-[25px] font-semibold leading-snug">
          صباح الخير، سلمى <span className="text-amber">·</span>
        </h1>
        <p className="relative mt-2 max-w-[280px] text-[12.5px] leading-6 text-white/80">
          لنطّلع على يوم ياسين ومريم. لديك ملاحظة جديدة من الأستاذ كريم.
        </p>
      </section>

      <main className="relative z-10 -mt-14 flex-1 px-5 pb-8">
        <div className="card animate-rise">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-[15px] font-semibold">حسابات الأبناء</h2>
            <Link href="/parent/children" className="link-more">
              الكل
              <Icon name="chevron-left" size={13} />
            </Link>
          </div>
          <div className="space-y-1">
            {children.map((c) => (
              <Link
                key={c.id}
                href={`/parent/children/${c.id}`}
                className="pressable -mx-1 flex items-center gap-3 rounded-lg p-2"
              >
                <Avatar initial={c.initial} tone={c.id === "yassine" ? "coral" : "brand"} online={c.connected} size="h-11 w-11 text-[16px]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-display text-[14px] font-semibold">{c.name}</p>
                    <span className="text-[10px] text-outline">{c.grade}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Progress value={(c.lessonsDone / c.lessonsTotal) * 100} tone={c.id === "yassine" ? "coral" : "brand"} height="h-1.5" className="max-w-[120px] flex-1" />
                    <span className="text-[10px] font-bold text-muted">
                      {c.lessonsDone}/{c.lessonsTotal} دروس
                    </span>
                  </div>
                </div>
                <Icon name="chevron-left" size={16} className="text-outline" />
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Link href="/parent/children" className="pressable flex items-center gap-2.5 rounded-lg border border-surface-high bg-white px-3 py-3">
            <span className="icon-bubble h-9 w-9 bg-brand-soft text-brand">
              <Icon name="user-plus" size={17} />
            </span>
            <span className="text-[12.5px] font-bold">إضافة طفل</span>
          </Link>
          <Link href="/parent/children" className="pressable flex items-center gap-2.5 rounded-lg border border-surface-high bg-white px-3 py-3">
            <span className="icon-bubble h-9 w-9 bg-amber-soft text-amber-deep">
              <Icon name="qr" size={17} />
            </span>
            <span className="text-[12.5px] font-bold">دعوة ربط</span>
          </Link>
        </div>

        <SectionHead title="دروس اليوم" action="كل الدروس" href="/parent/lessons" />
        <div className="card">
          <div className="flex items-start gap-3">
            <span className="icon-bubble h-11 w-11 bg-coral-soft text-coral-deep">
              <Icon name="play" size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[14.5px] font-semibold">الكسور: الجمع والطرح</p>
              <p className="meta mt-0.5">ياسين · الرياضيات · 25 دقيقة</p>
            </div>
            <Badge tone="coral">قيد الإنجاز</Badge>
          </div>
          <div className="mt-3.5 flex items-center gap-3">
            <Progress value={60} tone="coral" />
            <span className="shrink-0 text-[11px] font-bold text-coral-deep">60%</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-muted">
            <span>3 من 4 دروس مكتملة اليوم</span>
            <Link href="/parent/lessons/fractions-add" className="link-more">
              متابعة الدرس
              <Icon name="arrow-left" size={13} />
            </Link>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat value="6 أيام" label="سلسلة التعلّم" tone="amber" icon="flame" />
          <Stat value="1,240" label="نقاط ياسين" tone="brand" icon="star" />
          <Stat value="96%" label="نسبة الحضور" tone="success" icon="check-circle" />
        </div>

        <SectionHead title="ملاحظة الأستاذ" action="كل الملاحظات" href="/parent/notifications" />
        <div className="rounded-xl border border-amber/25 bg-amber-soft/60 p-4">
          <div className="flex items-center gap-2.5">
            <Avatar initial="ك" tone="amber" size="h-9 w-9 text-[13px]" />
            <div className="flex-1">
              <p className="text-[13px] font-bold text-amber-ink">الأستاذ كريم المنصوري</p>
              <p className="text-[10.5px] text-amber-deep/80">الرياضيات · قبل ساعتين</p>
            </div>
            <Icon name="message" size={18} className="text-amber-deep" />
          </div>
          <p className="mt-2.5 text-[12.5px] leading-6 text-amber-ink/90">
            «أداء ياسين ممتاز في جمع الكسور. أنصح بمراجعة درس المقارنة قبل الاختبار يوم الخميس.»
          </p>
          <Link href="/parent/assistant" className="btn-soft btn-sm mt-3 w-full bg-white text-amber-ink hover:bg-white">
            الردّ على الأستاذ
            <Icon name="send" size={14} />
          </Link>
        </div>

        <SectionHead title="تقدّم المواد" action="التفاصيل" href="/parent/progress" />
        <div className="card space-y-3">
          {subjects.slice(0, 3).map((s) => (
            <Link key={s.id} href={`/parent/subjects/${s.id}`} className="block">
              <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                <span className="flex items-center gap-2 font-bold">
                  <Icon name={s.icon} size={15} className={toneStyles[s.tone].text} />
                  {s.name}
                </span>
                <span className="text-[11px] font-bold text-muted">{s.progress}%</span>
              </div>
              <Progress value={s.progress} tone={s.tone} height="h-1.5" />
            </Link>
          ))}
        </div>

        <Link href="/parent/reports" className="btn-secondary mt-4 w-full">
          <Icon name="file" size={17} />
          تقرير الأسبوع جاهز للاطلاع
        </Link>
      </main>
    </Screen>
  );
}
