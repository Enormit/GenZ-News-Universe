import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        void: "#05050A",
        starcard: "#0D0F18",
        nebula: {
          DEFAULT: "#8B5CF6",
          glow: "#A78BFA",
        },
        starlight: "#06B6D4",
        supernova: "#F97316",
        aurora: "#10B981",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "var(--font-be-vietnam)", "sans-serif"],
        sans: ["var(--font-be-vietnam)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      backgroundImage: {
        "cosmic-radial":
          "radial-gradient(circle at 15% 10%, rgba(139, 92, 246, 0.16), transparent 40%), radial-gradient(circle at 85% 20%, rgba(6, 182, 212, 0.12), transparent 38%), radial-gradient(circle at 50% 90%, rgba(249, 115, 22, 0.08), transparent 45%)",
      },
    },
  },
  plugins: [],
};

export default config;
