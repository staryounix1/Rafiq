import { cn } from "./ui";

export function Logo({ className, tone = "brand" }: { className?: string; tone?: "brand" | "light" }) {
  const dark = tone === "brand";
  return (
    <span
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center rounded-[13px]",
        dark ? "bg-brand text-white" : "bg-white/15 text-white ring-1 ring-inset ring-white/25",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none">
        <path
          d="M4 7.5C4 6.7 4.7 6 5.5 6h4.1c1.2 0 2.4.5 2.4 1.6V18c0-1-1-1.6-2.2-1.6H5.4c-.8 0-1.4-.6-1.4-1.4V7.5Z"
          fill="currentColor"
          opacity=".92"
        />
        <path
          d="M20 7.5c0-.8-.7-1.5-1.5-1.5h-4.1c-1.2 0-2.4.5-2.4 1.6V18c0-1 1-1.6 2.2-1.6h4.4c.8 0 1.4-.6 1.4-1.4V7.5Z"
          fill="currentColor"
          opacity=".55"
        />
        <path d="M12 4.2l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7.7-1.6Z" fill="#F59E0B" />
      </svg>
    </span>
  );
}

export function Wordmark({ tone = "brand", className }: { tone?: "brand" | "light"; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Logo tone={tone} />
      <span className="leading-none">
        <span
          className={cn(
            "block font-display text-[19px] font-semibold tracking-tight",
            tone === "brand" ? "text-brand" : "text-white",
          )}
        >
          رفيق
        </span>
        <span
          className={cn(
            "mt-1 block text-[9.5px] font-bold tracking-[0.14em]",
            tone === "brand" ? "text-outline" : "text-white/80",
          )}
        >
          RAFIQ
        </span>
      </span>
    </span>
  );
}
