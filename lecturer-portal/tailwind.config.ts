import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0A1226",
          900: "#0F1B33",
          800: "#182746",
          700: "#22355B",
        },
        paper: "#F5F6F8",
        mist: "#EEF1F5",
        line: "#DEE3EA",
        accent: {
          50: "#EEF3FF",
          100: "#DCE7FF",
          500: "#2E5BFF",
          600: "#2449D8",
          700: "#1D3BB0",
        },
        success: {
          50: "#EAF7F1",
          600: "#0C7A5A",
          700: "#096148",
        },
        warning: {
          50: "#FFF7E8",
          600: "#9A6200",
          700: "#7A4E00",
        },
        danger: {
          50: "#FDF0EF",
          600: "#B42318",
          700: "#8F1D14",
        },
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 27, 51, 0.04), 0 12px 32px -20px rgba(15, 27, 51, 0.28)",
        lift: "0 24px 60px -28px rgba(15, 27, 51, 0.45)",
      },
      borderRadius: {
        xl: "14px",
        "2xl": "20px",
      },
      letterSpacing: {
        tightest: "-0.045em",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "soft-pulse": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
      },
      animation: {
        "fade-up": "fade-up 420ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "soft-pulse": "soft-pulse 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
