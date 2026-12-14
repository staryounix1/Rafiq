import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#191C1C",
        muted: "#40484B",
        outline: "#5B6467",
        line: "#BFC8CC",
        brand: {
          DEFAULT: "#004352",
          soft: "#E7F1F3",
          mid: "#0F5C6E",
          tint: "#D6E8EC",
        },
        coral: {
          DEFAULT: "#E05A47",
          deep: "#AB3425",
          ink: "#680200",
          soft: "#FFEDEA",
          wash: "#FFF6F4",
        },
        amber: {
          DEFAULT: "#F59E0B",
          deep: "#5C3305",
          ink: "#4C2700",
          soft: "#FFEEE2",
        },
        success: {
          DEFAULT: "#146C43",
          ink: "#0A3622",
          soft: "#D1F2E0",
        },
        danger: {
          DEFAULT: "#BA1A1A",
          soft: "#FFDAD6",
          ink: "#93000A",
        },
        surface: {
          DEFAULT: "#F8FAF9",
          low: "#F2F4F3",
          mid: "#ECEEED",
          high: "#E6E9E8",
        },
        canvas: {
          DEFAULT: "#E7EBE9",
          deep: "#DDE3E1",
        },
        warning: {
          DEFAULT: "#B45309",
          ink: "#5C3305",
          soft: "#FFEEE2",
        },
        info: {
          DEFAULT: "#0F5C6E",
          soft: "#E7F1F3",
        },
        exec: {
          bg: "#0D1117",
          deep: "#080C11",
          panel: "#161B22",
          raise: "#1C2430",
          line: "rgba(255,255,255,0.10)",
          text: "#E6EDF3",
          muted: "#9BA7B4",
          dim: "#6E7B8A",
          accent: "#10B981",
          "accent-deep": "#0B7A5B",
          "accent-soft": "rgba(16,185,129,0.12)",
          gold: "#D6A84B",
          "gold-soft": "rgba(214,168,75,0.14)",
          cyan: "#67E8F9",
        },
        warm: {
          bg: "#F7F6F1",
          forest: "#0E4F3C",
          deep: "#0B3F30",
          card: "#FFFDF9",
          emerald: "#10B981",
          gold: "#D9A544",
          ink: "#0F172A",
          muted: "#5B6472",
          line: "rgba(15,23,42,0.08)",
          "amber-soft": "#FBF3E4",
          "mint-soft": "#E9F4EE",
        },
      },
      fontFamily: {
        display: ["var(--font-readex)", "Tahoma", "sans-serif"],
        sans: ["var(--font-tajawal)", "Tahoma", "sans-serif"],
        mono: ["var(--font-plex)", "monospace"],
      },
      borderRadius: {
        DEFAULT: "10px",
        sm: "6px",
        md: "14px",
        lg: "16px",
        xl: "20px",
      },
      transitionDuration: { state: "120ms", enter: "220ms" },
      boxShadow: {
        card: "0 1px 2px rgba(25,28,28,0.04), 0 1px 1px rgba(0,67,82,0.02)",
        lift: "0 10px 24px -18px rgba(0,67,82,0.45), 0 2px 6px -3px rgba(25,28,28,0.08)",
        float: "0 12px 32px -12px rgba(0,67,82,0.28)",
        nav: "0 -8px 24px -18px rgba(25,28,28,0.45)",
        shell: "0 0 80px -30px rgba(0,67,82,0.35)",
      },
      keyframes: {
        rise: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pop: {
          "0%": { opacity: "0", transform: "scale(.94)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        grow: {
          "0%": { width: "0%" },
        },
      },
      animation: {
        rise: "rise 220ms cubic-bezier(0.2,0,0,1) both",
        pop: "pop 220ms cubic-bezier(0.2,0,0,1) both",
        grow: "grow 700ms cubic-bezier(0.2,0,0,1) both",
      },
    },
  },
  plugins: [],
};

export default config;
