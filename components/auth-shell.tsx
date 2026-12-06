import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";
import { Logo } from "./logo";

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
      <header className="flex items-center justify-between px-5 pt-5">
        <Link
          href={back}
          aria-label="رجوع"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-surface-high bg-white text-ink"
        >
          <Icon name="arrow-right" size={19} />
        </Link>
        <Logo />
        <span className="h-10 w-10" />
      </header>

      <main className="flex-1 px-5 pb-8 pt-6">
        <div className="animate-rise">
          {eyebrow ? (
            <span className="chip mb-3 bg-brand-soft text-brand">
              <Icon name="shield" size={12} />
              {eyebrow}
            </span>
          ) : null}
          <h1 className="font-display text-[26px] font-semibold leading-snug text-ink">{title}</h1>
          {sub ? <p className="mt-2 max-w-[330px] text-[13px] leading-7 text-muted">{sub}</p> : null}
        </div>
        <div className="mt-6 animate-rise">{children}</div>
        {footer ? <div className="mt-6 text-center text-[12.5px] text-muted">{footer}</div> : null}
      </main>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label className="block text-[13px] font-bold text-muted">{label}</label>
        {hint ? <span className="text-[11px] text-outline">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}
