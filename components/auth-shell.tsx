import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";
import { Logo } from "./logo";

const bullets = [
  "حساب مستقل لكل فرد في الأسرة",
  "متابعة الدروس والتقدّم أولًا بأول",
  "تقارير واضحة لولي الأمر والأستاذ",
];

export function AuthShell({
  title,
  sub,
  back = "/",
  children,
  footer,
  eyebrow,
}: {
  title: string;
  sub?: string;
  back?: string;
  children: ReactNode;
  footer?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="app-shell grid-paper flex min-h-dvh flex-col bg-surface">
      <header className="flex items-center justify-between px-5 pt-5 sm:px-8 lg:px-10">
        <Link
          href={back}
          aria-label="رجوع"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-surface-high bg-white text-ink transition hover:border-brand-tint hover:text-brand"
        >
          <Icon name="arrow-right" size={19} />
        </Link>
        <span className="flex items-center">
          <Logo />
          <span className="sr-only">رفيق</span>
        </span>
        <span aria-hidden className="h-11 w-11" />
      </header>

      <div className="flex flex-1 flex-col lg:flex-row lg:items-start lg:gap-8 lg:px-10 lg:pb-14 lg:pt-8">
        <aside
          aria-hidden
          className="hidden shrink-0 flex-col justify-between gap-10 rounded-2xl bg-brand p-7 text-white lg:flex lg:w-[42%] xl:w-[44%]"
        >
          <div>
            <span className="chip bg-white/15 text-white">
              <Icon name="sparkles" size={12} />
              رفيق · منظومة تعليمية
            </span>
            <p className="mt-5 font-display text-[22px] font-semibold leading-snug">
              مكان واحد للأسرة والأستاذ والتلميذ
            </p>
            <p className="mt-3 text-[13px] leading-7 text-white/80">
              تابع الحصص، راجع التقدّم، وتواصل مع الأسرة بواجهة عربية واضحة تعمل على الهاتف والحاسوب.
            </p>
          </div>
          <ul className="space-y-3">
            {bullets.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[13px] leading-6 text-white/90">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15">
                  <Icon name="check" size={12} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </aside>

        <main className="mx-auto w-full max-w-[520px] flex-1 px-5 pb-10 pt-6 sm:px-0 lg:mx-0 lg:pt-0">
          <div className="animate-rise">
            {eyebrow ? (
              <span className="chip mb-3 bg-brand-soft text-brand">
                <Icon name="shield" size={12} />
                {eyebrow}
              </span>
            ) : null}
            <h1 className="font-display text-[26px] font-semibold leading-snug text-ink sm:text-[28px]">
              {title}
            </h1>
            {sub ? <p className="mt-2 max-w-[38ch] text-[13px] leading-7 text-muted">{sub}</p> : null}
          </div>
          <div className="mt-6 animate-rise">{children}</div>
          {footer ? <div className="mt-6 text-center text-[12.5px] leading-6 text-muted">{footer}</div> : null}
        </main>
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="label mb-0">
            {label}
          </label>
        ) : (
          <span className="label mb-0">{label}</span>
        )}
        {hint ? <span className="text-[11px] text-outline">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}
