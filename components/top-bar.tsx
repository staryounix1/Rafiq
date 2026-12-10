import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";
import { cn } from "./ui";

export function TopBar({
  title,
  sub,
  back,
  action,
  className,
}: {
  title: string;
  sub?: string;
  back?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex items-center gap-3 border-b border-surface-high bg-surface/90 px-4 py-3 backdrop-blur-md sm:px-6",
        className,
      )}
    >
      {back ? (
        <Link
          href={back}
          aria-label="رجوع"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-surface-high bg-white text-ink transition hover:border-brand-tint hover:text-brand"
        >
          <Icon name="arrow-right" size={19} />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-[16px] font-semibold leading-tight sm:text-[17px]">{title}</h1>
        {sub ? <p className="mt-0.5 truncate text-[11px] text-outline">{sub}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function IconButton({
  icon,
  label,
  href,
  onClick,
  tone = "plain",
}: {
  icon: string;
  label: string;
  href?: string;
  onClick?: () => void;
  tone?: "plain" | "soft";
}) {
  const cls = cn(
    "flex h-11 w-11 items-center justify-center rounded-full transition",
    tone === "soft"
      ? "bg-brand-soft text-brand hover:bg-brand-tint"
      : "border border-surface-high bg-white text-ink hover:border-brand-tint hover:text-brand",
  );
  if (href) {
    return (
      <Link href={href} aria-label={label} className={cls}>
        <Icon name={icon} size={19} />
      </Link>
    );
  }
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cls}>
      <Icon name={icon} size={19} />
    </button>
  );
}
