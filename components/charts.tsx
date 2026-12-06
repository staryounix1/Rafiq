import { cn } from "./ui";

export function WeekBars({
  data,
  labels = ["س", "ح", "ن", "ث", "ر", "خ", "ج"],
  activeIndex = 6,
  max,
  tone = "brand",
}: {
  data: number[];
  labels?: string[];
  activeIndex?: number;
  max?: number;
  tone?: "brand" | "coral";
}) {
  const ceiling = max ?? Math.max(...data, 1);
  return (
    <div className="flex items-end justify-between gap-2" role="img" aria-label={`دقائق التعلّم اليومية: ${data.join("، ")}`}>
      {data.map((v, i) => {
        const h = Math.max(8, Math.round((v / ceiling) * 100));
        const active = i === activeIndex;
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex h-[92px] w-full items-end">
              <div
                className={cn(
                  "w-full rounded-[6px] transition-all",
                  active
                    ? tone === "brand"
                      ? "bg-brand"
                      : "bg-coral"
                    : "bg-brand-soft",
                )}
                style={{ height: `${h}%` }}
                title={`${v} دقيقة`}
              />
            </div>
            <span className={cn("text-[10.5px] font-bold", active ? "text-brand" : "text-outline")}>{labels[i]}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Donut({
  value,
  size = 112,
  stroke = 10,
  tone = "#004352",
  label,
  sub,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: string;
  label?: string;
  sub?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (Math.min(100, Math.max(0, value)) / 100) * c;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${value} بالمئة`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E6E9E8" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-[24px] font-semibold leading-none text-ink">{label ?? `${value}%`}</span>
        {sub ? <span className="mt-1 text-[10px] font-bold text-outline">{sub}</span> : null}
      </div>
    </div>
  );
}

export function Sparkline({ data, tone = "#E05A47" }: { data: number[]; tone?: string }) {
  const w = 120;
  const h = 34;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / Math.max(1, max - min)) * (h - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-[120px]" aria-hidden>
      <polyline points={pts} fill="none" stroke={tone} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
