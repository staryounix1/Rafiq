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
  return <main className={cn("flex-1 px-5 pb-8 pt-4", className)}>{children}</main>;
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
    <div className="mb-3 mt-6 flex items-center justify-between gap-2">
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
  return (
    <div
      className={cn("overflow-hidden rounded-full bg-surface-high", height, className)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500 ease-out", toneStyles[tone].bar)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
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
    <div className={cn("rounded-lg px-3 py-3", toneStyles[tone].soft)}>
      <div className={cn("flex items-center gap-1.5 font-display text-[20px] font-semibold", toneStyles[tone].text)}>
        {icon ? <Icon name={icon} size={16} /> : null}
        {value}
      </div>
      <div className="mt-0.5 text-[11px] font-medium text-muted">{label}</div>
    </div>
  );
}

export function Badge({ tone = "brand", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn("chip", toneStyles[tone].soft, toneStyles[tone].text)}>{children}</span>;
}

export function EmptyState({ icon, title, body }: { icon: string; title: string; body: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white px-6 py-10 text-center">
      <span className="icon-bubble h-14 w-14 bg-surface-mid text-outline">
        <Icon name={icon} size={26} />
      </span>
      <p className="mt-3 font-display text-[16px] font-semibold">{title}</p>
      <p className="mt-1 text-[13px] leading-6 text-muted">{body}</p>
    </div>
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
