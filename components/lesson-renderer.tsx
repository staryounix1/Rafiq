import type { LessonBlock } from "@/lib/content/types";

function Cell({ children, head }: { children: React.ReactNode; head?: boolean }) {
  if (head) {
    return <th className="border border-surface-high bg-surface-low px-3 py-2 text-right text-[13px] font-bold text-brand">{children}</th>;
  }
  return <td className="border border-surface-high px-3 py-2 text-[14px] text-muted">{children}</td>;
}

export function LessonRenderer({ blocks }: { blocks: LessonBlock[] }) {
  if (!blocks.length) {
    return <p className="text-[14px] text-outline">لا يوجد شرح منشور لهذا الدرس بعد.</p>;
  }

  return (
    <div className="space-y-4">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "heading":
            return (
              <h2 key={i} className="mt-6 flex items-center gap-2 font-display text-[18px] font-bold text-brand first:mt-0">
                <span className="h-4 w-1 rounded-full bg-coral" aria-hidden />
                {block.text}
              </h2>
            );
          case "text":
            return (
              <p key={i} className="text-[15px] leading-8 text-muted">
                {block.text}
              </p>
            );
          case "definition":
            return (
              <div key={i} className="rounded-lg border border-brand-tint bg-brand-soft/60 p-4">
                <p className="text-[13px] font-bold text-brand">{block.term}</p>
                <p className="mt-1 text-[14px] leading-7 text-muted">{block.text}</p>
              </div>
            );
          case "rule":
            return (
              <div key={i} className="rounded-lg border-r-4 border-brand bg-surface-low p-4 text-[14px] font-bold leading-7 text-brand">
                {block.text}
              </div>
            );
          case "example":
            return (
              <div key={i} className="rounded-lg border border-amber-soft bg-amber-soft/50 p-4">
                <p className="text-[12px] font-bold text-amber-deep">مثال محلول</p>
                <p className="mt-1 text-[14px] leading-7 text-ink">{block.text}</p>
              </div>
            );
          case "formula":
            return (
              <p key={i} dir="ltr" className="rounded-lg bg-ink px-4 py-3 text-center font-mono text-[15px] text-white">
                {block.text}
              </p>
            );
          case "image":
            return (
              <figure key={i} className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={block.url} alt={block.caption ?? "صورة من الدرس"} className="w-full rounded-lg border border-surface-high object-cover" />
                {block.caption ? <figcaption className="text-center text-[12px] text-outline">{block.caption}</figcaption> : null}
              </figure>
            );
          case "table":
            return (
              <div key={i} className="overflow-x-auto">
                <table className="w-full border-collapse text-right">
                  <thead>
                    <tr>
                      {block.headers.map((h, hi) => (
                        <Cell key={hi} head>
                          {h}
                        </Cell>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, ri) => (
                      <tr key={ri}>
                        {row.map((cell, ci) => (
                          <Cell key={ci}>{cell}</Cell>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "list":
            return (
              <ul key={i} className="space-y-2">
                {block.items.map((item, ii) => (
                  <li key={ii} className="flex gap-2 text-[15px] leading-7 text-muted">
                    <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
