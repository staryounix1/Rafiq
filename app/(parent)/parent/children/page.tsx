import Link from "next/link";
import { CopyCode } from "@/components/copy-code";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Avatar, Badge, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { children } from "@/lib/data";
import { LinkedChildren } from "@/components/platform/linked-children";

export default function ParentChildrenPage() {
  return (
    <Screen>
      <TopBar title="الأبناء" sub="حساب واحد لكل أفراد الأسرة" back="/parent" action={<Link href="/parent/children" aria-label="إضافة طفل" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand"><Icon name="plus" size={19} /></Link>} />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="rounded-xl bg-brand px-4 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2 space-x-reverse">
              {children.map((c) => (
                <span key={c.id} className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-brand bg-white/15 font-display text-[13px] font-semibold">
                  {c.initial}
                </span>
              ))}
            </div>
            <div className="flex-1">
              <p className="font-display text-[15px] font-semibold">أسرة بنعلي</p>
              <p className="text-[11px] text-white/80">{children.length} أبناء مرتبطون · حساب واحد</p>
            </div>
            <Link href="/parent/settings" aria-label="إدارة الحساب" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
              <Icon name="settings" size={16} />
            </Link>
          </div>
        </div>

        <SectionHead title="الأبناء المرتبطون" action={`${children.length} أبناء`} />
        <div className="space-y-3">
          {children.map((c) => {
            const tone = c.id === "yassine" ? "coral" : "brand";
            return (
              <div key={c.id} className="card">
                <div className="flex items-center gap-3">
                  <Avatar initial={c.initial} tone={tone} size="h-12 w-12 text-[18px]" online={c.connected} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[15px] font-semibold">{c.name}</p>
                    <p className="meta mt-0.5">
                      {c.age} سنوات · {c.grade}
                    </p>
                  </div>
                  <Badge tone={c.connected ? "success" : "brand"}>
                    {c.connected ? "متصل" : "غير متصل"}
                  </Badge>
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-surface-low py-2">
                    <p className="font-display text-[15px] font-semibold text-ink">{c.points}</p>
                    <p className="text-[10px] text-outline">نقطة</p>
                  </div>
                  <div className="rounded-lg bg-surface-low py-2">
                    <p className="font-display text-[15px] font-semibold text-ink">{c.streak} أيام</p>
                    <p className="text-[10px] text-outline">سلسلة</p>
                  </div>
                  <div className="rounded-lg bg-surface-low py-2">
                    <p className="font-display text-[15px] font-semibold text-ink">{c.attendance}%</p>
                    <p className="text-[10px] text-outline">حضور</p>
                  </div>
                </div>

                <div className="mt-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-muted">دروس اليوم</span>
                    <span className="text-outline">
                      {c.lessonsDone}/{c.lessonsTotal}
                    </span>
                  </div>
                  <Progress value={(c.lessonsDone / c.lessonsTotal) * 100} tone={tone} />
                </div>

                <div className="mt-3.5 flex gap-2">
                  <Link href={`/parent/children/${c.id}`} className="btn-primary btn-sm flex-1">
                    عرض الملف
                    <Icon name="arrow-left" size={14} />
                  </Link>
                  <Link href="/parent/reports" className="btn-secondary btn-sm flex-1">
                    <Icon name="file" size={14} />
                    التقرير
                  </Link>
                </div>

                <div className={`mt-3 flex items-center gap-2 rounded-md px-2.5 py-2 ${toneStyles[tone].soft}`}>
                  <Icon name="smartphone" size={14} className={toneStyles[tone].text} />
                  <p className="text-[10.5px] font-medium text-muted">
                    {c.connected ? "الجهاز مرتبط — آخر نشاط قبل 5 دقائق" : "رمز الربط ينتظر الإدخال على جهاز الطفل"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <SectionHead title="الحسابات المرتبطة في قاعدة البيانات" action="مباشر" />
        <div className="card mb-2">
          <LinkedChildren />
        </div>

        <SectionHead title="دعوة ربط جديدة" />
        <div className="card">
          <p className="text-[12.5px] leading-6 text-muted">
            شارك هذا الرمز مع طفلك ليدخله في تطبيق رفيق على جهازه، أو دع الأستاذ يطبع البطاقة.
          </p>
          <div className="mt-3">
            <CopyCode code="482 913" />
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[11px] text-outline">صالح لمدة 24 ساعة</span>
            <button type="button" className="link-more">
              <Icon name="qr" size={14} />
              عرض الرمز
            </button>
          </div>
        </div>

        <button type="button" className="btn-ghost mt-3 w-full border border-dashed border-line">
          <Icon name="user-plus" size={17} />
          إضافة طفل آخر
        </button>
      </main>
    </Screen>
  );
}
