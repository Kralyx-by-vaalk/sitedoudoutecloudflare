import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#3E3560",
        "ink-soft": "#6B6288",
        page: "#EEF5FF",
        sky: "#D0DEFF",
        rose: "#F9CFE0",
        "rose-deep": "#F7A8C6",
        mint: "#C9F0C4",
        butter: "#FFEDB3",
        lavender: "#E0D8FA",
        peach: "#FFD5B8",
      },
      fontFamily: {
        display: ["var(--font-display)", "ui-rounded", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
