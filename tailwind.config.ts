import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--canvas)",
        surface: "var(--surface)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        line: "var(--line)",
        forest: { DEFAULT: "var(--forest)", dark: "var(--forest-dark)" },
        clay: "var(--clay)",
        "on-accent": "var(--on-accent)",
        amber: "var(--amber)",
        "blue-muted": "var(--blue-muted)",
        danger: "var(--danger)",
        "success-bg": "var(--success-bg)",
        "subtle-bg": "var(--subtle-bg)",
        tint: {
          forest: "var(--tint-forest)",
          blue: "var(--tint-blue)",
          amber: "var(--tint-amber)",
          danger: "var(--tint-danger)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
