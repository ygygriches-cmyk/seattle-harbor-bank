import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f0f4fb",
          100: "#dce6f5",
          200: "#b9cde9",
          300: "#8fadd6",
          400: "#5f86bd",
          500: "#3d639f",
          600: "#2a4c80",
          700: "#1e3a66",
          800: "#14294d",
          900: "#0b1e3a",
          950: "#061226",
        },
        gold: {
          50: "#fbf8f1",
          100: "#f5edd9",
          200: "#ead9b0",
          300: "#ddc27f",
          400: "#cfa855",
          500: "#c09a3e",
          600: "#a67e30",
          700: "#866229",
          800: "#6f5025",
          900: "#5d4222",
        },
        harbor: "#0b1e3a",
      },
      fontFamily: {
        serif: ['"Playfair Display"', "Georgia", "serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 8px 30px rgba(11,30,58,0.08)",
        card: "0 2px 12px rgba(11,30,58,0.06), 0 12px 32px rgba(11,30,58,0.06)",
        lift: "0 16px 48px rgba(11,30,58,0.14)",
      },
    },
  },
  plugins: [],
};

export default config;
