import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        charcoal: "#151817",
        ivory: "#F3F1E8",
        forest: "#526B43",
        lime: "#B9D67A",
        muted: "#92978F",
        surface: {
          light: "#FFFFFF",
          dark: "#1C201E",
        },
        canvas: {
          light: "#F3F1E8",
          dark: "#151817",
        },
      },
      fontFamily: {
        sans: [
          "Geist",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        mono: [
          "Geist Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      borderRadius: {
        editorial: "3px",
      },
    },
  },
  plugins: [],
} satisfies Config;
