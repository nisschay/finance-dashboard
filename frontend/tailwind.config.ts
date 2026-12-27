import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["var(--font-geist)", "system-ui", "sans-serif"] },
      colors: {
        page: "var(--page)",
        panel: "var(--panel)",
        raised: "var(--raised)",
        line: "var(--line)",
        control: "var(--control)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        brand: "var(--brand)",
        danger: "var(--danger)",
        income: "var(--income)",
        expense: "var(--expense)",
      },
    },
  },
  plugins: [],
};

export default config;
