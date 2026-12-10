import Link from "next/link";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { AccountFirstName } from "@/components/platform/account-name";
import { Avatar, Badge, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { children, lessons, subjects } from "@/lib/data";

export default function StudentHome() {
  const child = children[0];
  const lesson = lessons[0];

  return (
    <Screen>
      <section className="relative overflow-hidden rounded-b-[32px] bg-coral-deep px-5 pb-20 pt-5 text-white sm:px-7 sm:pt-6 lg:pb-24">
        <div className="pointer-events-none absolute -left-10 -top-14 h-44 w-44 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -right-6 top-24 h-24 w-24 rounded-full border-[6px] border-white/10" />
        <div className="relative flex items-center justify-between">
          <Wordmark tone="light" />
          <div className="flex items-center gap-2">
            <span className="flex h-11 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[12px] font-bold">
              <Icon name="flame" size={16} className="text-amber" />
              {child.streak}
            </span>
            <Avatar initial={child.initial} tone="coral" size="h-11 w-11 text-[16px]" />
          </div>
        </div>
        <p className="relative mt-6 text-[13px] font-medium text-white/85">
          أهلاً <AccountFirstName fallback="بك" /> 👋
        </p>
        <h1 className="relative mt-1 font-display text-[26px] font-semibold leading-snug sm:text-[29px]">
          جاهز لمغامرة اليوم؟
        </h1>
        <p className="relative mt-2 max-w-[260px] text-[12.5px] leading-6 text-white/82 sm:max-w-[420px] sm:text-[13.5px]">
          تبقّى درس واحد لإكمال هدفك. 15 دقيقة وتصبح بطل الكسور!
        </p>
      </section>

      <main className="relative z-10 -mt-14 flex-1 px-5 pb-8 sm:px-6 lg:px-7">
        <Link href={`/student/lessons/${lesson.id}`} className="card animate-rise block">
          <div className="flex items-center justify-between">
            <Badge tone="coral">
              <Icon name="play" size={11} />
              أكمل من حيث توقفت
            </Badge>
            <span className="flex items-center gap-1 text-[10.5px] font-bold text-outline">
              <Icon name="clock" size={12} />
              10 دقائق متبقية
            </span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <span className="icon-bubble h-12 w-12 bg-brand-soft text-brand">
              <Icon name="calculator" size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[16px] font-semibold">{lesson.title}</p>
              <p className="meta mt-0.5">الرياضيات · الدرس 3</p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Progress value={lesson.progress} tone="coral" />
            <span className="text-[11px] font-bold text-coral-deep">{lesson.progress}%</span>
          </div>
          <div className="mt-3 flex h-10 items-center justify-center gap-2 rounded-md bg-[#C0472F] text-[13px] font-bold text-white">
            <Icon name="play" size={16} />
            متابعة الدرس
          </div>
        </Link>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-amber-soft px-2 py-3 text-center">
            <Icon name="flame" size={18} className="mx-auto text-amber-deep" />
            <p className="mt-1 font-display text-[15px] font-semibold text-amber-ink">{child.streak} أيام</p>
            <p className="text-[9.5px] text-amber-deep/70">سلسلة</p>
          </div>
          <div className="rounded-xl bg-brand-soft px-2 py-3 text-center">
            <Icon name="star" size={18} className="mx-auto text-brand" />
            <p className="mt-1 font-display text-[15px] font-semibold text-brand">{child.points}</p>
            <p className="text-[9.5px] text-brand/60">نقطة</p>
          </div>
          <div className="rounded-xl bg-success-soft px-2 py-3 text-center">
            <Icon name="target" size={18} className="mx-auto text-success" />
            <p className="mt-1 font-display text-[15px] font-semibold text-success">3/4</p>
            <p className="text-[9.5px] text-success/60">دروس اليوم</p>
          </div>
        </div>

        <SectionHead title="موادّي" action="الكل" href="/student/lessons" />
        <div className="grid grid-cols-2 gap-2.5">
          {subjects.slice(0, 4).map((s) => (
            <Link key={s.id} href={`/student/lessons?subject=${s.id}`} className="pressable card p-3">
              <span className={`icon-bubble h-10 w-10 rounded-[14px] ${toneStyles[s.tone].soft} ${toneStyles[s.tone].text}`}>
                <Icon name={s.icon} size={20} />
              </span>
              <p className="mt-2 text-[13px] font-bold">{s.name}</p>
              <div className="mt-2 flex items-center gap-1.5">
                <Progress value={s.progress} tone={s.tone} height="h-1.5" />
                <span className="text-[9.5px] font-bold text-outline">{s.progress}%</span>
              </div>
            </Link>
          ))}
        </div>

        <SectionHead title="تحدّي اليوم" />
        <div className="grid-paper overflow-hidden rounded-xl border border-amber/30 bg-amber-soft p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-amber-deep">
              <Icon name="zap" size={22} />
            </span>
            <div className="flex-1">
              <p className="font-display text-[15px] font-semibold text-amber-ink">بطل الكسور</p>
              <p className="mt-1 text-[11.5px] leading-5 text-amber-ink/75">
                أجب على 4 أسئلة واربح 50 نقطة وشارة جديدة.
              </p>
            </div>
          </div>
          <Link href={`/student/quiz/${lesson.id}`} className="btn-coral mt-3 w-full">
            <Icon name="play" size={16} />
            ابدأ التحدّي
          </Link>
        </div>

        <SectionHead title="آخر إنجاز" action="كل الإنجازات" href="/student/achievements" />
        <div className="flex items-center gap-3 rounded-xl border border-surface-high bg-white p-3.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-soft text-amber-deep">
            <Icon name="trophy" size={24} />
          </span>
          <div className="flex-1">
            <p className="text-[13px] font-bold">المثابر الذهبي</p>
            <p className="mt-0.5 text-[10.5px] text-outline">6 أيام متتالية من التعلّم · اليوم</p>
          </div>
          <Link href="/student/achievements" className="link-more">
            عرض
          </Link>
        </div>
      </main>
    </Screen>
  );
}
