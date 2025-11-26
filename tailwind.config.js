module.exports = {
  content: [
    "./src*.{js,ts,jsx,tsx}",
    "./src/app*.{js,ts,jsx,tsx}",
    "./src/components*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#0a174e",
          light: "#1e3a8a",
          dark: "#07103a",
          50: "#f0f4ff",
          100: "#e0eaff",
          200: "#c7d8ff",
          300: "#a5bcff",
          400: "#8191ff",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#3730a3",
          900: "#312e81",
        },
        accent: {
          DEFAULT: "#ffffff",
          dark: "#f8fafc",
          light: "#ffffff",
        },
        secondary: {
          DEFAULT: "#1b263b",
          light: "#334155",
          dark: "#0f172a",
        },
        gray: {
          50: "#f9fafb",
          100: "#f3f4f6",
          200: "#e5e7eb",
          300: "#d1d5db",
          400: "#9ca3af",
          500: "#6b7280",
          600: "#4b5563",
          700: "#374151",
          800: "#1f2937",
          900: "#111827",
        },
        blue: {
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          300: "#93c5fd",
          400: "#60a5fa",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#1d4ed8",
          800: "#1e40af",
          900: "#1e3a8a",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Arial", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
      boxShadow: {
        premium: "0 4px 20px rgba(10, 23, 78, 0.08)",
        "premium-lg": "0 12px 40px rgba(10, 23, 78, 0.15)",
        "premium-xl": "0 20px 60px rgba(10, 23, 78, 0.20)",
      },
      borderRadius: {
        premium: "16px",
        "premium-lg": "20px",
      },
      backdropBlur: {
        premium: "12px",
      },
    },
  },
  plugins: [require("@headlessui/tailwindcss")],
};