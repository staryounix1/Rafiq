import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";
import type { Tone } from "@/lib/data";

export const toneStyles: Record<Tone, { soft: string; text: string; solid: string; bar: string }> = {
  brand: { soft: "bg-brand-soft", text: "text-brand", solid: "bg-brand", bar: "bg-brand" },
  coral: { soft: "bg-coral-soft", text: "text-coral-deep", solid: "bg-coral", bar: "bg-coral" },
  amber: { soft: "bg-amber-soft", text: "text-amber-deep", solid: "bg-amber", bar: "bg-amber" },
  success: { soft: "bg-success-soft", text: "text-success", solid: "bg-success", bar: "bg-success" },
};

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("app-shell flex min-h-dvh flex-col", className)}>{children}</div>
  );
}

export function Body({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn("flex-1 px-5 pb-8 pt-4 sm:px-6 lg:px-7", className)}>{children}</main>;
}

export function SectionHead({
  title,
  action,
  href,
  icon,
}: {
  title: string;
  action?: string;
  href?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-3 mt-7 flex items-center justify-between gap-2 first:mt-0">
      <h2 className="section-title">{title}</h2>
      {action && href ? (
        <Link href={href} className="link-more">
          {action}
          <Icon name="chevron-left" size={14} />
        </Link>
      ) : (
        <div>{icon}</div>
      )}
    </div>
  );
}

export function Progress({
  value,
  tone = "brand",
  className,
  height = "h-2",
  label = "نسبة التقدّم",
}: {
  value: number;
  tone?: Tone;
  className?: string;
  height?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("overflow-hidden rounded-full bg-surface-high", height, className)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${Math.round(clamped)}%`}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500 ease-out", toneStyles[tone].bar)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function Avatar({
  initial,
  tone = "brand",
  size = "h-11 w-11 text-[16px]",
  online,
}: {
  initial: string;
  tone?: Tone;
  size?: string;
  online?: boolean;
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full font-display font-semibold",
          toneStyles[tone].soft,
          toneStyles[tone].text,
          size,
        )}
      >
        {initial}
      </span>
      {online ? (
        <span className="absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border-2 border-white bg-success" />
      ) : null}
    </span>
  );
}

export function Stat({
  value,
  label,
  tone = "brand",
  icon,
}: {
  value: string;
  label: string;
  tone?: Tone;
  icon?: string;
}) {
  return (
    <div className={cn("min-w-0 rounded-lg px-3 py-3 sm:px-3.5", toneStyles[tone].soft)}>
      <div
        className={cn(
          "flex items-center gap-1.5 truncate font-display text-[20px] font-semibold tabular-nums sm:text-[21px]",
          toneStyles[tone].text,
        )}
      >
        {icon ? <Icon name={icon} size={16} /> : null}
        {value}
      </div>
      <div className="mt-0.5 truncate text-[11px] font-medium text-muted">{label}</div>
    </div>
  );
}

export function Badge({ tone = "brand", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn("chip whitespace-nowrap", toneStyles[tone].soft, toneStyles[tone].text)}>
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white px-6 py-10 text-center sm:py-12">
      <span className="icon-bubble h-14 w-14 bg-surface-mid text-outline">
        <Icon name={icon} size={26} />
      </span>
      <p className="mt-3 font-display text-[16px] font-semibold">{title}</p>
      <p className="mt-1 max-w-[36ch] text-[13px] leading-6 text-muted">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}

export function LoadingCard({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("card animate-pulse", className)} aria-hidden>
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3 w-2/5" />
          <Skeleton className="h-2.5 w-3/5" />
        </div>
      </div>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn("mt-3 h-2.5", i % 2 === 0 ? "w-full" : "w-4/5")} />
      ))}
    </div>
  );
}

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <span
      role="status"
      aria-label="جارٍ التحميل"
      className={cn("inline-block animate-spin rounded-full border-2 border-current border-t-transparent", className)}
      style={{ width: size, height: size }}
    />
  );
}

export function IconBubble({
  name,
  tone = "brand",
  size = "h-11 w-11",
  iconSize = 20,
}: {
  name: string;
  tone?: Tone;
  size?: string;
  iconSize?: number;
}) {
  return (
    <span className={cn("icon-bubble", size, toneStyles[tone].soft, toneStyles[tone].text)}>
      <Icon name={name} size={iconSize} />
    </span>
  );
}
