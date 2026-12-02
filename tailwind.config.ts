import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#080808",
        charcoal: "#141414",
        "mafia-red": "#D71932",
        flame: "#FF7920",
        cream: "#F5EBDD",
        gold: "#C9A66B",
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        anton: ["var(--font-anton)", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        editorial: ["var(--font-editorial)", "Georgia", "serif"],
      },
      backgroundImage: {
        "radial-ember":
          "radial-gradient(circle at 50% 50%, rgba(200, 16, 46, 0.16), rgba(255, 107, 0, 0.06) 40%, transparent 72%)",
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        steam: {
          "0%": { transform: "translateY(0) scale(0.95)", opacity: "0" },
          "30%": { opacity: "0.35" },
          "100%": { transform: "translateY(-48px) scale(1.25)", opacity: "0" },
        },
      },
      animation: {
        marquee: "marquee 32s linear infinite",
        steam: "steam 4.5s ease-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
