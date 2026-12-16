import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#05080A",
        graphite: "#0E181A",
        midnight: "#080B0D",
        teal: {
          grid: "#20E6CF",
          hover: "#00BFAF",
          mint: "#5CFFE0",
        },
        violetData: "#7C8CFF",
        solar: "#F5A623",
        mint: "#5CFFE0",
        clay: "#FF5C6C",
      },
      fontFamily: {
        display: ["'Space Grotesk'", "system-ui", "-apple-system", "sans-serif"],
        sans: ["'Inter'", "system-ui", "-apple-system", "sans-serif"],
      },
      borderRadius: {
        panel: "24px",
        card: "18px",
      },
    },
  },
  plugins: [],
};

export default config;
