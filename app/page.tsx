import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { Screen } from "@/components/ui";
import { VersionLine } from "@/components/version-line";

const roles = [
  {
    href: "/parent/login",
    title: "منصة الوالدين",
    desc: "تابع تقدّم أبنائك وتواصل مع الأساتذة",
    icon: "users",
    tone: "bg-brand text-white",
    circle: "bg-white/10 text-white",
    primary: true,
  },
  {
    href: "/teacher/login",
    title: "منصة الأستاذ",
    desc: "أقسامك، تقييمك، وتحضيرك في مكان واحد",
    icon: "school",
    tone: "bg-white text-ink border border-surface-high",
    circle: "bg-amber-soft text-amber-deep",
  },
  {
    href: "/student/invite",
    title: "منصة التلميذ",
    desc: "دروس تفاعلية مكيّفة حسب سنّك",
    icon: "cap",
    tone: "bg-white text-ink border border-surface-high",
    circle: "bg-coral-soft text-coral-deep",
  },
];

export default function Home() {
  return (
    <Screen>
      <section
        aria-label="مقدمة رفيق"
        className="relative overflow-hidden rounded-b-[34px] bg-brand px-5 pb-24 pt-5 text-white sm:px-7 sm:pt-6 lg:px-10"
      >
        <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-white/[0.06]" />
        <div className="pointer-events-none absolute -right-10 top-28 h-32 w-32 rounded-full border border-white/10" />
        <div className="relative flex items-center justify-between">
          <Wordmark tone="light" />
          <Link
            href="/parent/login"
            className="inline-flex min-h-[40px] items-center rounded-full border border-white/25 px-4 text-[12.5px] font-bold text-white/90 transition hover:bg-white/10"
          >
            تسجيل الدخول
          </Link>
        </div>

        <div className="relative mt-8">
          <span className="chip bg-amber/15 text-amber">
            <Icon name="sparkles" size={13} />
            منظومة تعليمية متكاملة
          </span>
          <h1 className="mt-4 font-display text-[30px] font-semibold leading-[1.35] sm:text-[34px] lg:text-[38px]">
            تعلّمٌ يبدأ من البيت
            <br />
            <span className="text-white/82">ويرافق طفلك في كل خطوة</span>
          </h1>
          <p className="mt-3 max-w-[300px] text-[13px] leading-7 text-white/82 sm:max-w-[460px] sm:text-[14px]">
            رفيق يجمع الأسرة والمدرسة والتلميذ في تطبيق واحد: دروس تفاعلية، متابعة يومية، وتقييم واضح.
          </p>
        </div>
      </section>

      <div role="region" aria-label="صورة توضيحية" className="relative -mt-20 px-5 sm:px-6 lg:px-7">
        <div className="overflow-hidden rounded-xl border-4 border-surface bg-amber-soft shadow-float">
          <Image
            src="/generated/rafiq-hero.jpg"
            alt="أم وطفلها يتعلمان معاً على لوح رقمي"
            width={1110}
            height={832}
            priority
            className="h-auto max-h-[300px] w-full object-cover object-[center_35%] sm:max-h-[340px]"
          />
        </div>
      </div>

      <main className="flex-1 px-5 pb-8 pt-4 sm:px-6 lg:px-7">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="section-title">اختر منصّتك</h2>
            <p className="meta mt-1">ثلاث تجارب، هدف واحد: نجاح الطفل.</p>
          </div>
          <span className="text-[11.5px] font-bold text-outline">٣ منصّات</span>
        </div>

        <div className="space-y-2.5 sm:space-y-3">
          {roles.map((r) => (
            <Link
              key={r.href}
              href={r.href}
              className={`pressable flex items-center gap-3.5 rounded-xl p-4 sm:gap-4 sm:p-5 ${r.tone}`}
            >
              <span
                className={`icon-bubble h-12 w-12 ${r.circle} ${r.primary ? "ring-1 ring-inset ring-white/20" : ""}`}
              >
                <Icon name={r.icon} size={23} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[16px] font-semibold sm:text-[17px]">{r.title}</span>
                <span
                  className={`mt-1 block text-[12px] sm:text-[13px] ${r.primary ? "text-white/85" : "text-muted"} sm:truncate`}
                >
                  {r.desc}
                </span>
              </span>
              <Icon name="chevron-left" size={18} className={r.primary ? "text-white/75" : "text-outline"} />
            </Link>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { icon: "shield", label: "خصوصية محمية" },
            { icon: "cap", label: "محتوى مُعتمد" },
            { icon: "smartphone", label: "يعمل دون اتصال" },
          ].map((f) => (
            <div
              key={f.label}
              className="flex flex-col items-center gap-1.5 rounded-lg border border-surface-high bg-white px-2 py-3 text-center sm:py-4"
            >
              <Icon name={f.icon} size={17} className="text-brand" />
              <span className="text-[11px] font-bold text-muted sm:text-[12px]">{f.label}</span>
            </div>
          ))}
        </div>

        <VersionLine text="رفيق · الإصدار ١.١ — صُنع بحبّ للمدرسة المغربية" />
      </main>
    </Screen>
  );
}
