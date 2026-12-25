import type { Config } from "tailwindcss";

const withVar = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: withVar("--primary"),
          hover: withVar("--primary-hover"),
          soft: withVar("--primary-soft"),
          fg: withVar("--primary-fg"),
        },
        surface: { DEFAULT: withVar("--surface"), muted: withVar("--surface-muted"), sunken: withVar("--surface-sunken") },
        border: { DEFAULT: withVar("--border"), strong: withVar("--border-strong") },
        fg: { DEFAULT: withVar("--fg"), muted: withVar("--fg-muted"), subtle: withVar("--fg-subtle") },
        /* Desk chrome */
        window: withVar("--window"),
        head: { DEFAULT: withVar("--head"), fg: withVar("--head-fg") },
        green: withVar("--green"),
        cream: { DEFAULT: withVar("--cream"), strip: withVar("--cream-strip") },
        select: withVar("--select"),
        th: withVar("--th-fg"),
        linkred: withVar("--link-red"),
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      /* Classic desktop: square panels, barely rounded buttons. */
      borderRadius: { sm: "1px", DEFAULT: "2px", md: "2px", lg: "3px", xl: "3px", "2xl": "3px", "3xl": "4px" },
      fontSize: { "2xs": ["10.5px", "14px"] },
      boxShadow: {
        card: "1px 1px 0 0 rgb(0 0 0 / 0.06)",
        pop: "2px 3px 8px rgb(0 0 0 / 0.28)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "scale-in": { from: { opacity: "0", transform: "scale(0.97) translateY(4px)" }, to: { opacity: "1", transform: "scale(1) translateY(0)" } },
        "slide-up": { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: {
        "fade-in": "fade-in 150ms ease-out",
        "scale-in": "scale-in 160ms ease-out",
        "slide-up": "slide-up 200ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
