"use client";

import { useId } from "react";

// Hand-built artwork for «نمط المستكشف» (grades 4–6). Each piece is vector with
// its own gradients so the screens stay sharp at any size and no photo asset is
// needed. The references are painted scenes: warm sky over the kasbah, brass
// instruments, parchment and gold. The same pieces double as subject tiles and
// lesson thumbnails.

type ArtProps = { className?: string; title?: string };

function artProps(title?: string) {
  return title
    ? { role: "img" as const, "aria-label": title }
    : { "aria-hidden": true as const, focusable: "false" as const };
}

/** Warm sunset over a kasbah, with the Atlas behind it — the home hero. */
export function KasbahScene({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d3b4a" />
          <stop offset="0.45" stopColor="#2f7280" />
          <stop offset="0.72" stopColor="#c98a4b" />
          <stop offset="1" stopColor="#f0b969" />
        </linearGradient>
        <linearGradient id={`${g}-dune`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2b071" />
          <stop offset="1" stopColor="#a9712f" />
        </linearGradient>
        <linearGradient id={`${g}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d99a5b" />
          <stop offset="1" stopColor="#8f5624" />
        </linearGradient>
        <radialGradient id={`${g}-sun`}>
          <stop offset="0" stopColor="#ffe3a1" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffe3a1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="220" fill={`url(#${g}-sky)`} />
      <circle cx="316" cy="128" r="72" fill={`url(#${g}-sun)`} />
      <path d="M0 132 62 84l34 30 40-42 46 52 34-26 58 44v26H0Z" fill="#204d5b" opacity="0.9" />
      <path d="m96 114 40-42 20 24-14 18Z" fill="#cfe8ec" opacity="0.85" />
      <path d="M0 150c70-16 130 10 196-2s142-8 204 10v62H0Z" fill="#b9834a" opacity="0.65" />
      <path d="M0 172c86-18 150 12 214 0s136-4 186 12v36H0Z" fill={`url(#${g}-dune)`} />
      <g>
        <rect x="232" y="104" width="132" height="76" rx="3" fill={`url(#${g}-wall)`} />
        <rect x="222" y="74" width="30" height="106" rx="3" fill="#c78a4c" />
        <rect x="346" y="84" width="26" height="96" rx="3" fill="#c78a4c" />
        <g fill="#7d4a1d">
          <path d="M222 74h30v-6l-5 4-5-4-5 4-5-4-5 4-5-4Z" />
          <path d="M346 84h26v-6l-4 4-5-4-5 4-4-4-4 4Z" />
          <path d="M232 104h132v-6l-8 5-8-5-8 5-8-5-8 5-8-5-8 5-8-5-8 5-8-5-8 5-8-5-8 5-8-5-8 5Z" />
        </g>
        <g fill="#2b1d10" opacity="0.85">
          <path d="M244 168v-26a10 10 0 0 1 20 0v26Z" />
          <path d="M284 168v-22a8 8 0 0 1 16 0v22Z" />
          <path d="M318 168v-22a8 8 0 0 1 16 0v22Z" />
          <rect x="231" y="98" width="10" height="16" rx="5" />
          <rect x="352" y="104" width="9" height="14" rx="4" />
        </g>
      </g>
      <g fill="#173f34">
        <path d="M52 176c0-26 6-40 6-52 0-8-6-10-14-8 10-6 16-2 16 4l4 56Z" />
        <path d="M52 132c-14-10-26-6-30 2 12-2 20 2 24 10Zm0 6c14-12 26-8 30 0-12-2-20 2-24 10Z" />
        <path d="M84 182c0-20 4-32 4-42 0-6-4-8-11-6 8-5 12-2 12 3l3 45Z" />
        <path d="M84 148c-11-8-20-5-23 1 9-1 15 2 18 8Zm0 5c11-9 20-6 23 0-9-2-15 1-18 7Z" />
      </g>
      <g>
        <rect x="374" y="46" width="3" height="64" fill="#e8dcc4" />
        <path d="M377 46h28v18h-28Z" fill="#c1272d" />
        <path d="m386 50 3 7 6-3-3 7 5 5h-8l-3-6-3 6h-8l5-5-3-7 6 3Z" fill="#0f6b3f" />
      </g>
      <g stroke="#f6e6c8" strokeWidth="1.6" strokeLinecap="round" opacity="0.8">
        <path d="m64 52 8-4 8 4M86 44l6-3 6 3" fill="none" />
      </g>
      <rect y="176" width="400" height="44" fill="#062730" opacity="0.55" />
    </svg>
  );
}

/** A mosque tower at dusk — the profile hero. */
export function MinaretScene({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 400 180" className={className} preserveAspectRatio="xMidYMid slice" {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#06313f" />
          <stop offset="0.6" stopColor="#12616f" />
          <stop offset="1" stopColor="#c98a4b" />
        </linearGradient>
        <linearGradient id={`${g}-tower`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e3b47a" />
          <stop offset="1" stopColor="#9a6128" />
        </linearGradient>
        <linearGradient id={`${g}-roof`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3fb391" />
          <stop offset="1" stopColor="#0f6b58" />
        </linearGradient>
      </defs>
      <rect width="400" height="180" fill={`url(#${g}-sky)`} />
      <circle cx="70" cy="42" r="16" fill="#f8e7c0" opacity="0.9" />
      <circle cx="64" cy="38" r="16" fill="#0a3a48" />
      <g fill="#fbe9b8" opacity="0.8">
        <circle cx="130" cy="30" r="1.6" />
        <circle cx="176" cy="48" r="1.2" />
        <circle cx="236" cy="26" r="1.8" />
        <circle cx="290" cy="54" r="1.2" />
      </g>
      <path d="M0 132c60-24 104 6 160-6s92-18 140 2 78 16 100 12v40H0Z" fill="#0a3d47" opacity="0.8" />
      <g>
        <rect x="238" y="58" width="62" height="86" fill={`url(#${g}-tower)`} />
        <rect x="252" y="34" width="34" height="26" fill={`url(#${g}-tower)`} />
        <path d="M244 58h50l-8-12h-34Z" fill={`url(#${g}-roof)`} />
        <path d="M254 34h30l-6-10h-18Z" fill={`url(#${g}-roof)`} />
        <path d="M264 24h10l-5-9Z" fill="#f0a81a" />
        <circle cx="269" cy="13" r="2.4" fill="#ffd75e" />
        <g fill="#3a2410" opacity="0.8">
          <path d="M258 100v-18a6 6 0 0 1 12 0v18Z" />
          <path d="M278 100v-18a6 6 0 0 1 12 0v18Z" />
          <rect x="262" y="42" width="14" height="10" rx="5" />
        </g>
        <g stroke="#f8d98a" strokeWidth="2" fill="none" opacity="0.9">
          <rect x="238" y="58" width="62" height="86" />
        </g>
      </g>
      <path d="M0 140h400v40H0Z" fill="#062730" opacity="0.75" />
    </svg>
  );
}

/** Bab Mansour: horseshoe arches under zellige. */
export function BabMansourArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 160 160" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-stone`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9c995" />
          <stop offset="1" stopColor="#b07a3a" />
        </linearGradient>
        <linearGradient id={`${g}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d8fa0" />
          <stop offset="1" stopColor="#bcd9d7" />
        </linearGradient>
      </defs>
      <rect width="160" height="160" fill={`url(#${g}-sky)`} />
      <rect x="0" y="118" width="160" height="42" fill="#c08f4f" />
      <rect x="8" y="28" width="144" height="98" rx="4" fill={`url(#${g}-stone)`} />
      <g fill="#0f4c5c" opacity="0.85">
        <rect x="8" y="28" width="144" height="10" />
        <g>
          {Array.from({ length: 12 }).map((_, i) => (
            <rect key={i} x={12 + i * 12} y="42" width="8" height="8" rx="1" opacity={i % 2 ? 0.5 : 0.9} />
          ))}
        </g>
      </g>
      <path d="M56 118V76a24 24 0 0 1 48 0v42Z" fill="#1d3b3f" />
      <path d="M60 118V78a20 20 0 0 1 40 0v40Z" fill="#2c1408" />
      <path d="M56 118V76a24 24 0 0 1 48 0v42" fill="none" stroke="#ffd75e" strokeWidth="2.5" />
      <g fill="none" stroke="#ffd75e" strokeWidth="1.6" opacity="0.85">
        <path d="M28 118V96a9 9 0 0 1 18 0v22Z" />
        <path d="M114 118V96a9 9 0 0 1 18 0v22Z" />
      </g>
      <g fill="#2c1408" opacity="0.75">
        <path d="M30 118V97a7 7 0 0 1 14 0v21Z" />
        <path d="M116 118V97a7 7 0 0 1 14 0v21Z" />
      </g>
      <path d="M0 126h160v6H0Z" fill="#8a5c25" />
      <g fill="#0f6b3f">
        <circle cx="20" cy="140" r="9" opacity="0.9" />
        <circle cx="140" cy="140" r="9" opacity="0.9" />
      </g>
    </svg>
  );
}

/** Snow-capped Atlas peaks. */
export function AtlasPeakArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b6f80" />
          <stop offset="1" stopColor="#a9d8dd" />
        </linearGradient>
        <linearGradient id={`${g}-rock`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5d7f88" />
          <stop offset="1" stopColor="#22424b" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${g}-sky)`} />
      <circle cx="88" cy="30" r="12" fill="#ffe9ae" opacity="0.9" />
      <path d="M0 96 34 44l20 26 18-22 30 40 18 12v20H0Z" fill={`url(#${g}-rock)`} />
      <path d="m34 44 10 14-6 4-6-3-7 5Z" fill="#eaf6f8" />
      <path d="m72 48 8 12-6 3-5-4-6 4Z" fill="#eaf6f8" />
      <path d="M0 104c24-6 44 4 66 0s38-2 54 4v12H0Z" fill="#14343c" />
      <g fill="#0f6b3f" opacity="0.9">
        <circle cx="18" cy="100" r="5" />
        <circle cx="102" cy="102" r="6" />
      </g>
    </svg>
  );
}

/** Three Roman arches in sandstone — the lesson thumbnails. */
export function RomanArchArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a8fa3" />
          <stop offset="1" stopColor="#d9c9a6" />
        </linearGradient>
        <linearGradient id={`${g}-stone`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e7cfa4" />
          <stop offset="1" stopColor="#b78f57" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${g}-sky)`} />
      <rect x="6" y="30" width="108" height="12" rx="2" fill={`url(#${g}-stone)`} />
      <rect x="6" y="38" width="108" height="8" fill="#8e6a38" opacity="0.6" />
      <g fill={`url(#${g}-stone)`}>
        <rect x="8" y="46" width="10" height="58" />
        <rect x="34" y="46" width="10" height="58" />
        <rect x="55" y="46" width="10" height="58" />
        <rect x="76" y="46" width="10" height="58" />
        <rect x="102" y="46" width="10" height="58" />
      </g>
      <g fill="#3d2a12" opacity="0.65">
        <path d="M18 104V68a9 9 0 0 1 16 0v36Z" />
        <path d="M65 104V68a9 9 0 0 1 16 0v36Z" />
        <path d="M86 104V68a9 9 0 0 1 16 0v36Z" />
      </g>
      <rect x="0" y="104" width="120" height="16" fill="#8e6a38" />
    </svg>
  );
}

/** Open mushaf with a gold frame — التربية الإسلامية. */
export function MushafArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#10694f" />
          <stop offset="1" stopColor="#063a2c" />
        </linearGradient>
        <linearGradient id={`${g}-page`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fdf4dc" />
          <stop offset="1" stopColor="#f2e3bb" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${g}-bg)`} />
      <circle cx="60" cy="46" r="34" fill="#ffd75e" opacity="0.12" />
      <path d="M18 82c10-8 24-8 34-2 10-6 24-6 34 2l-4 6c-8-6-20-6-30 0-10-6-22-6-30 0Z" fill="#0a4a37" />
      <path d="M22 44c12-4 24-2 32 4v34c-8-6-20-8-32-4Z" fill={`url(#${g}-page)`} />
      <path d="M98 44c-12-4-24-2-32 4v34c8-6 20-8 32-4Z" fill={`url(#${g}-page)`} />
      <g fill="none" stroke="#c08f2f" strokeWidth="1.4">
        <path d="M27 50c9-2 18-1 24 3M27 57c9-2 18-1 24 3M27 64c9-2 18-1 24 3M27 71c9-2 18-1 24 3" />
        <path d="M93 50c-9-2-18-1-24 3M93 57c-9-2-18-1-24 3M93 64c-9-2-18-1-24 3M93 71c-9-2-18-1-24 3" />
        <circle cx="60" cy="58" r="7" />
        <path d="m60 51 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#c08f2f" />
      </g>
      <g stroke="#7a5a1c" strokeWidth="1">
        <path d="M60 48v34" />
      </g>
    </svg>
  );
}

/** Open book, quill and ink — اللغة العربية. */
export function QuillBookArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a5a1c" />
          <stop offset="1" stopColor="#4a2c08" />
        </linearGradient>
        <linearGradient id={`${g}-page`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff6e0" />
          <stop offset="1" stopColor="#efdcb3" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${g}-bg)`} />
      <circle cx="60" cy="58" r="36" fill="#ffd75e" opacity="0.14" />
      <path d="M24 80c10-6 22-6 34 0 12-6 24-6 34 0l-3 6c-9-5-20-5-31 1-11-6-22-6-31-1Z" fill="#3a2410" />
      <path d="M22 48c12-5 24-3 32 4v30c-8-7-20-9-32-4Z" fill={`url(#${g}-page)`} />
      <path d="M98 48c-12-5-24-3-32 4v30c8-7 20-9 32-4Z" fill={`url(#${g}-page)`} />
      <g fill="none" stroke="#b0894a" strokeWidth="1.3">
        <path d="M28 55c8-2 16-1 22 3M28 62c8-2 16-1 22 3M28 69c8-2 16-1 22 3M92 55c-8-2-16-1-22 3M92 62c-8-2-16-1-22 3M92 69c-8-2-16-1-22 3" />
      </g>
      <path d="M64 54c8-16 20-24 30-26-4 10-12 22-24 30Z" fill="#f4e6c8" />
      <path d="M64 54c8-16 20-24 30-26" fill="none" stroke="#fff8e8" strokeWidth="1.6" />
      <path d="M70 58l6 6-10 3Z" fill="#2a1a08" />
      <ellipse cx="60" cy="94" rx="12" ry="7" fill="#1e1206" />
      <ellipse cx="60" cy="92" rx="9" ry="5" fill="#5b3a10" />
    </svg>
  );
}

/** Calculator with geometric solids — الرياضيات. */
export function CalculatorArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1a6ea8" />
          <stop offset="1" stopColor="#08355a" />
        </linearGradient>
        <linearGradient id={`${g}-body`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dfeefb" />
          <stop offset="1" stopColor="#8fb8d6" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${g}-bg)`} />
      <circle cx="60" cy="58" r="38" fill="#7fd3ff" opacity="0.14" />
      <g transform="rotate(-8 46 62)">
        <rect x="26" y="34" width="40" height="58" rx="6" fill={`url(#${g}-body)`} />
        <rect x="32" y="40" width="28" height="12" rx="3" fill="#123b52" />
        <g fill="#123b52">
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => (
              <rect key={`${row}-${col}`} x={33 + col * 9} y={58 + row * 10} width="6" height="6" rx="1.5" />
            )),
          )}
        </g>
      </g>
      <g>
        <path d="M78 40l16-8 16 8v18l-16 8-16-8Z" fill="#4cc9f0" opacity="0.9" />
        <path d="M78 40l16-8 16 8-16 8Z" fill="#a9ecff" />
        <path d="M110 40v18l-16 8V48Z" fill="#1b9bd1" />
      </g>
      <path d="M86 92 100 68l14 24Z" fill="#ffd75e" opacity="0.9" />
      <path d="M86 92 100 68l14 24Z" fill="none" stroke="#f0a81a" strokeWidth="1.5" />
      <circle cx="30" cy="100" r="9" fill="#ff9f43" opacity="0.9" />
    </svg>
  );
}

/** Microscope under an atom orbit — النشاط العلمي. */
export function MicroscopeArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a2d8a" />
          <stop offset="1" stopColor="#22123a" />
        </linearGradient>
        <linearGradient id={`${g}-metal`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e8f0ff" />
          <stop offset="1" stopColor="#7f92b5" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${g}-bg)`} />
      <circle cx="64" cy="54" r="36" fill="#c084fc" opacity="0.16" />
      <g fill="none" stroke="#8ef0c0" strokeWidth="1.6" opacity="0.85">
        <ellipse cx="66" cy="46" rx="34" ry="13" transform="rotate(-24 66 46)" />
        <ellipse cx="66" cy="46" rx="34" ry="13" transform="rotate(36 66 46)" />
        <circle cx="52" cy="34" r="3" fill="#8ef0c0" stroke="none" />
        <circle cx="84" cy="58" r="2.4" fill="#ffd75e" stroke="none" />
      </g>
      <g>
        <path d="M44 96h34v6H44Z" fill="#9fb3cf" />
        <path d="M56 96V70h12v26Z" fill={`url(#${g}-metal)`} />
        <path d="M50 70h26v-6H50Z" fill="#93a8c7" />
        <path d="M60 64V44h8v20Z" fill={`url(#${g}-metal)`} />
        <path d="M56 44h16l-4-8H60Z" fill="#cfd9ec" />
        <circle cx="64" cy="34" r="5" fill="#8ef0c0" opacity="0.8" />
        <path d="M46 82c0-8 6-12 12-12" fill="none" stroke="#93a8c7" strokeWidth="4" />
      </g>
      <g fill="#ffd75e" opacity="0.9">
        <circle cx="26" cy="46" r="2.5" />
        <circle cx="96" cy="30" r="2" />
        <circle cx="92" cy="88" r="2.5" />
      </g>
    </svg>
  );
}

/** Globe over an old map — الاجتماعيات. */
export function GlobeArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9a6b22" />
          <stop offset="1" stopColor="#4a2c08" />
        </linearGradient>
        <radialGradient id={`${g}-globe`} cx="0.35" cy="0.3">
          <stop offset="0" stopColor="#bfe9ef" />
          <stop offset="0.6" stopColor="#3f97a8" />
          <stop offset="1" stopColor="#14576a" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${g}-bg)`} />
      <path d="M14 84c18-8 34-6 46 2s26 8 46-2v20H14Z" fill="#e6d1a6" opacity="0.45" />
      <circle cx="60" cy="54" r="32" fill={`url(#${g}-globe)`} />
      <g fill="#2c7a4b" opacity="0.9">
        <path d="M40 40c6-6 16-8 22-2s-2 14-8 18-14 0-14-16Z" />
        <path d="M72 62c6-2 12 2 12 8s-6 10-12 8-4-14 0-16Z" />
      </g>
      <g fill="none" stroke="#eaf7f9" strokeWidth="1.2" opacity="0.6">
        <ellipse cx="60" cy="54" rx="32" ry="12" />
        <ellipse cx="60" cy="54" rx="12" ry="32" />
        <circle cx="60" cy="54" r="32" />
      </g>
      <path d="M92 26v10M88 31h10" stroke="#ffd75e" strokeWidth="2" strokeLinecap="round" />
      <path d="M60 86v10M42 96h36" stroke="#c9a15a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Eiffel silhouette with speech bubbles — اللغة الفرنسية. */
export function EiffelArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a8324f" />
          <stop offset="1" stopColor="#4a0f22" />
        </linearGradient>
        <linearGradient id={`${g}-iron`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe6c4" />
          <stop offset="1" stopColor="#d08a4a" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${g}-bg)`} />
      <circle cx="60" cy="52" r="36" fill="#ffd75e" opacity="0.1" />
      <path d="M60 20v8M56 46h8M50 68h20M42 92h36" stroke={`url(#${g}-iron)`} strokeWidth="4" strokeLinecap="round" />
      <path d="M60 28 52 92h16Z" fill="none" stroke={`url(#${g}-iron)`} strokeWidth="3" />
      <path d="M53 60h14M47 80h26" stroke={`url(#${g}-iron)`} strokeWidth="3" />
      <path d="M0 92h120v28H0Z" fill="#2b0a12" opacity="0.7" />
      <g>
        <path d="M18 28h20a6 6 0 0 1 0 12H26l-4 6v-6h-4a6 6 0 0 1 0-12Z" fill="#fff" opacity="0.92" />
        <circle cx="24" cy="34" r="1.6" fill="#a8324f" />
        <circle cx="30" cy="34" r="1.6" fill="#a8324f" />
        <path d="M84 14h22a6 6 0 0 1 0 12h-4v6l-4-6H84a6 6 0 0 1 0-12Z" fill="#ffd75e" opacity="0.92" />
      </g>
      <ellipse cx="60" cy="108" rx="30" ry="4" fill="#000" opacity="0.25" />
    </svg>
  );
}

/** Brass compass on a scroll — the default subject and the day's lesson. */
export function CompassArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 160 160" className={className} {...artProps(title)}>
      <defs>
        <radialGradient id={`${g}-brass`} cx="0.35" cy="0.3">
          <stop offset="0" stopColor="#ffe9b0" />
          <stop offset="0.55" stopColor="#e0a544" />
          <stop offset="1" stopColor="#8a5a1c" />
        </radialGradient>
        <linearGradient id={`${g}-scroll`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8eccf" />
          <stop offset="1" stopColor="#d9c092" />
        </linearGradient>
        <linearGradient id={`${g}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c98a4b" />
          <stop offset="1" stopColor="#5d3410" />
        </linearGradient>
      </defs>
      <rect width="160" height="160" fill={`url(#${g}-bg)`} />
      <path d="M14 116c30-16 46 6 68-2s36-18 64-6v30H14Z" fill="#2f5f52" opacity="0.55" />
      <g transform="rotate(-12 80 84)">
        <rect x="22" y="64" width="116" height="42" rx="6" fill={`url(#${g}-scroll)`} />
        <rect x="22" y="64" width="116" height="42" rx="6" fill="none" stroke="#a98752" strokeWidth="1.4" />
        <g stroke="#a98752" strokeWidth="1.4" opacity="0.8">
          <path d="M34 78h40M34 86h32M34 94h44" />
        </g>
      </g>
      <circle cx="88" cy="66" r="38" fill="#3a2408" opacity="0.35" />
      <circle cx="88" cy="62" r="36" fill={`url(#${g}-brass)`} />
      <circle cx="88" cy="62" r="29" fill="#fdf3dc" />
      <circle cx="88" cy="62" r="29" fill="none" stroke="#8a5a1c" strokeWidth="1.6" />
      <g>
        <path d="m88 38 5 20-5 4-5-4Z" fill="#b3261e" />
        <path d="m88 86 5-20-5-4-5 4Z" fill="#0f6b3f" />
        <path d="m64 62 14 4v-8Z" fill="#5b4a2a" />
        <path d="m112 62-14 4v-8Z" fill="#5b4a2a" />
        <circle cx="88" cy="62" r="4" fill="#8a5a1c" />
      </g>
      <g fill="#8a5a1c" fontSize="7" fontWeight="700" textAnchor="middle" fontFamily="serif">
        <text x="88" y="34">ش</text>
        <text x="88" y="96">ج</text>
        <text x="62" y="65">غ</text>
        <text x="114" y="65">ق</text>
      </g>
    </svg>
  );
}

/** Open treasure chest with a purple glow — the unit finale. */
export function ChestArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c98a4b" />
          <stop offset="1" stopColor="#5d3410" />
        </linearGradient>
        <radialGradient id={`${g}-glow`}>
          <stop offset="0" stopColor="#e9c8ff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#a855f7" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill="#2b1245" />
      <circle cx="60" cy="54" r="46" fill={`url(#${g}-glow)`} />
      <path d="M22 62h76v34a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6Z" fill={`url(#${g}-wood)`} />
      <path d="M26 62c0-14 8-22 34-22s34 8 34 22Z" fill="#8f5624" />
      <path d="M24 58h72v8H24Z" fill="#ffd75e" />
      <rect x="52" y="64" width="16" height="18" rx="3" fill="#ffd75e" />
      <circle cx="60" cy="72" r="3" fill="#5d3410" />
      <g fill="#e9c8ff" opacity="0.9">
        <circle cx="38" cy="34" r="2.5" />
        <circle cx="82" cy="28" r="2" />
        <circle cx="66" cy="40" r="1.8" />
        <circle cx="48" cy="26" r="1.6" />
      </g>
      <path d="M24 96h72" stroke="#ffd75e" strokeWidth="3" />
    </svg>
  );
}

/** Gold gate between palms — trophy «مؤرخ المغرب». */
export function GateTrophyArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="0.5" stopColor="#ffd75e" />
          <stop offset="1" stopColor="#c58312" />
        </linearGradient>
        <radialGradient id={`${g}-glow`}>
          <stop offset="0" stopColor="#ffd75e" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffd75e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="58" fill={`url(#${g}-glow)`} />
      <path d="M32 92V54h8v38Zm48 0V54h8v38Z" fill={`url(#${g}-gold)`} />
      <path d="M26 52h68l-6-10H32Z" fill="#ffe9a1" />
      <path d="M40 92V66a20 20 0 0 1 40 0v26Z" fill="#123b46" />
      <path d="M40 92V66a20 20 0 0 1 40 0v26" fill="none" stroke={`url(#${g}-gold)`} strokeWidth="4" />
      <path d="M52 92V78a8 8 0 0 1 16 0v14Z" fill="#0b2b33" />
      <g fill="#0f6b3f">
        <path d="M20 96c0-16 4-24 4-32h4l2 32Z" />
        <path d="M100 96c0-16 4-24 4-32h4l2 32Z" />
      </g>
      <rect x="22" y="94" width="76" height="6" rx="3" fill={`url(#${g}-gold)`} />
    </svg>
  );
}

/** Glowing blue cube — trophy «سيد الحساب». */
export function GemCubeArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b6f0ff" />
          <stop offset="1" stopColor="#3aa0ff" />
        </linearGradient>
        <linearGradient id={`${g}-b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4fc3f7" />
          <stop offset="1" stopColor="#1553c9" />
        </linearGradient>
        <radialGradient id={`${g}-glow`}>
          <stop offset="0" stopColor="#4fc3f7" stopOpacity="0.55" />
          <stop offset="1" stopColor="#4fc3f7" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="58" fill={`url(#${g}-glow)`} />
      <path d="M60 16 96 34v40L60 104 24 74V34Z" fill={`url(#${g}-b)`} />
      <path d="M60 16 96 34 60 52 24 34Z" fill={`url(#${g}-a)`} />
      <path d="M60 52v52L24 74V34Z" fill="#1d4ed8" opacity="0.55" />
      <g fill="none" stroke="#d7f6ff" strokeWidth="1.4" opacity="0.8">
        <path d="M24 34 60 52l36-18M60 52v52" />
      </g>
      <g fill="#a5f3fc" opacity="0.9">
        <circle cx="34" cy="24" r="2" />
        <circle cx="88" cy="20" r="2.4" />
        <circle cx="96" cy="90" r="2" />
        <circle cx="20" cy="86" r="2.4" />
      </g>
    </svg>
  );
}

/** Lightning bolt in laurels — trophy «صقر السرعة». */
export function BoltTrophyArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3c0" />
          <stop offset="0.55" stopColor="#ffd75e" />
          <stop offset="1" stopColor="#b9740c" />
        </linearGradient>
        <radialGradient id={`${g}-glow`}>
          <stop offset="0" stopColor="#ffd75e" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffd75e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="58" fill={`url(#${g}-glow)`} />
      <circle cx="60" cy="60" r="40" fill={`url(#${g}-gold)`} />
      <circle cx="60" cy="60" r="33" fill="#5d3410" opacity="0.85" />
      <path d="M68 28 44 64h14l-6 28 26-38H62Z" fill="#ffe9a1" />
      <g fill="#0f6b3f" opacity="0.9">
        <path d="M18 92c-6-12-6-24 0-34 2 12 6 20 12 26Z" />
        <path d="M102 92c6-12 6-24 0-34-2 12-6 20-12 26Z" />
      </g>
    </svg>
  );
}

/** Silver shield with a padlock — the sealed trophy. */
export function ShieldLockArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-steel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e9f1f7" />
          <stop offset="0.5" stopColor="#9fb3c8" />
          <stop offset="1" stopColor="#4b6175" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="58" fill="#9fb3c8" opacity="0.12" />
      <path d="M60 14 98 30v30c0 24-16 40-38 48-22-8-38-24-38-48V30Z" fill={`url(#${g}-steel)`} />
      <path d="M60 22 90 34v26c0 20-13 33-30 40-17-7-30-20-30-40V34Z" fill="none" stroke="#5b7186" strokeWidth="2" />
      <rect x="44" y="54" width="32" height="26" rx="5" fill="#3d4f60" />
      <path d="M50 54v-8a10 10 0 0 1 20 0v8" fill="none" stroke="#c9d7e3" strokeWidth="4" />
      <circle cx="60" cy="66" r="4" fill="#c9d7e3" />
    </svg>
  );
}

/** Small gold cup for the home footer strip. */
export function TrophyCupArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 96 96" className={className} {...artProps(title)}>
      <defs>
        <linearGradient id={`${g}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2b8" />
          <stop offset="0.5" stopColor="#ffd75e" />
          <stop offset="1" stopColor="#b9740c" />
        </linearGradient>
      </defs>
      <path d="M28 30h40v22a20 20 0 0 1-40 0Z" fill={`url(#${g}-gold)`} />
      <path d="M28 34H16v8a14 14 0 0 0 14 14M68 34h12v8a14 14 0 0 1-14 14" fill="none" stroke="#e0a33a" strokeWidth="4" />
      <rect x="42" y="70" width="12" height="10" fill="#c58312" />
      <rect x="30" y="80" width="36" height="8" rx="3" fill={`url(#${g}-gold)`} />
      <path d="m48 38 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#8a5a1c" opacity="0.7" />
    </svg>
  );
}

/** Three gold stars — a finished lesson. */
export function StarsRow({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 60 18" className={className} {...artProps(title)}>
      {[8, 30, 52].map((x, index) => (
        <path
          key={x}
          transform={`translate(${x} 9)`}
          d="M0-8 2.4-2.6 8-2 4 2 5 8 0 5-5 8-4 2-8-2-2.4-2.6Z"
          fill="#ffd75e"
          opacity={index === 2 ? 0.55 : 1}
        />
      ))}
    </svg>
  );
}

/** Glowing bulb — «خلاصة ذكية». */
export function BulbArt({ className, title }: ArtProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 96 96" className={className} {...artProps(title)}>
      <defs>
        <radialGradient id={`${g}-glow`}>
          <stop offset="0" stopColor="#fff2b8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffd75e" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${g}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff8dc" />
          <stop offset="1" stopColor="#ffcf4d" />
        </linearGradient>
      </defs>
      <circle cx="48" cy="44" r="42" fill={`url(#${g}-glow)`} />
      <path d="M48 12c-14 0-24 11-24 24 0 9 5 14 8 20 2 4 3 7 3 10h26c0-3 1-6 3-10 3-6 8-11 8-20 0-13-10-24-24-24Z" fill={`url(#${g}-glass)`} />
      <path d="M41 22c-6 4-9 10-9 16" fill="none" stroke="#fffdf0" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <g stroke="#8a5a1c" strokeWidth="3" strokeLinecap="round">
        <path d="M36 70h24M39 78h18" />
      </g>
      <path d="M48 36v20M42 44h12" stroke="#b9740c" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

/** Moroccan flag. */
export function FlagArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 64 44" className={className} {...artProps(title)}>
      <rect width="64" height="44" rx="4" fill="#c1272d" />
      <path
        d="m32 12 4.4 10.4 11.2.6-8.6 7.3 3 11-10-6.4-10 6.4 3-11-8.6-7.3 11.2-.6Z"
        fill="none"
        stroke="#0f6b3f"
        strokeWidth="2.2"
      />
    </svg>
  );
}

/** Filled and empty hearts for the quiz lives row. */
export function HeartArt({ filled = true, className }: { filled?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      <path
        d="M12 20.5S3.5 15 3.5 9.2A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.5 3.1C20.5 15 12 20.5 12 20.5Z"
        fill={filled ? "#ff5566" : "none"}
        stroke={filled ? "#ff8a95" : "rgba(255,255,255,0.35)"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Subject tile art with its own tint, matched by name (Arabic or French). */
export function ExplorerSubjectArt({ name, className }: { name?: string | null; className?: string }) {
  const subject = name ?? "";
  if (/إسلام|قرآن|تربية إسلامية/.test(subject)) return <MushafArt className={className} />;
  if (/عربي|عربية|لغة عربية/.test(subject)) return <QuillBookArt className={className} />;
  if (/رياض/.test(subject)) return <CalculatorArt className={className} />;
  if (/علم|نشاط/.test(subject)) return <MicroscopeArt className={className} />;
  if (/اجتماع|تاريخ|جغراف/.test(subject)) return <GlobeArt className={className} />;
  if (/فرنسي|français|francais/i.test(subject)) return <EiffelArt className={className} />;
  if (/إنجليز|english/i.test(subject)) return <GlobeArt className={className} />;
  return <CompassArt className={className} />;
}

/** Glow tint behind a subject's art, so six tiles read as six places. */
export function explorerSubjectTint(name?: string | null): string {
  const subject = name ?? "";
  if (/إسلام|قرآن/.test(subject)) return "rgba(63, 179, 145, 0.35)";
  if (/عربي|عربية/.test(subject)) return "rgba(240, 168, 26, 0.32)";
  if (/رياض/.test(subject)) return "rgba(56, 182, 255, 0.35)";
  if (/علم|نشاط/.test(subject)) return "rgba(168, 85, 247, 0.35)";
  if (/اجتماع|تاريخ|جغراف/.test(subject)) return "rgba(255, 215, 94, 0.3)";
  if (/فرنسي/i.test(subject)) return "rgba(255, 85, 102, 0.3)";
  return "rgba(37, 194, 217, 0.32)";
}
