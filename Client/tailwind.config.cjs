module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        // Portrait only (any width): for form width etc. without affecting landscape
        "portrait": { raw: "(orientation: portrait)" },
        // Base landscape: all viewports ≥1024px wide in landscape (two-column layout)
        "lg-landscape": { raw: "(min-width: 1024px) and (orientation: landscape)" },
        "lg-landscape-short": { raw: "(min-width: 1024px) and (orientation: landscape) and (max-height: 800px)" },

        // Desktop / web only: tall landscape (excludes tablets e.g. iPad 1024px height)
        "web-landscape": { raw: "(min-width: 1280px) and (orientation: landscape) and (min-height: 1080px)" },

        // Tablet: iPad Pro–sized viewports
        "ipad-landscape": { raw: "(orientation: landscape) and (min-width: 1024px) and (max-height: 1024px)" },
        "ipad-portrait": { raw: "(orientation: portrait) and (min-width: 1024px) and (max-width: 1024px)" },

        // iPad Mini landscape only (1024×768): smaller form
        "ipad-mini-landscape": { raw: "(orientation: landscape) and (min-width: 1024px) and (max-width: 1024px) and (max-height: 800px)" },
        // iPad Mini portrait only (768×1024): compact form
        "ipad-mini-portrait": { raw: "(orientation: portrait) and (min-width: 768px) and (max-width: 819px)" },
        // iPad Air portrait (820×1180): reduce bottom gap, separate from Mini
        "ipad-air-portrait": { raw: "(orientation: portrait) and (min-width: 820px) and (max-width: 834px)" },

        // Air + Mini landscape only (e.g. iPad Air 1180×820, iPad Mini 1024×768): smaller form, no other devices/portrait
        "air-mini-landscape": { raw: "(orientation: landscape) and (min-width: 1024px) and (max-height: 820px)" },

        // Device landscape (e.g. other tablets 1024+ width, max-height 900): compact form layout
        "device-landscape": { raw: "(orientation: landscape) and (min-width: 1024px) and (max-height: 900px)" },

        // Tablet portrait (e.g. Surface Pro 7 912×1368, iPad 768–1024): footer spacing only
        "tablet-portrait": { raw: "(orientation: portrait) and (min-width: 768px) and (max-width: 1024px)" },
      },
      fontFamily: {
        display: ["Outfit", "system-ui", "sans-serif"],
        sans: ["Plus Jakarta Sans", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        brand: {
          50: "#f0f9ff",
          100: "#e0f2fe",
          200: "#bae6fd",
          300: "#7dd3fc",
          400: "#38bdf8",
          500: "#0ea5e9",
          600: "#0284c7",
          700: "#0369a1",
          800: "#075985",
          900: "#0c4a6e",
          950: "#082f49",
        },
        prize: {
          DEFAULT: "#d97706",
          light: "#fbbf24",
          dark: "#b45309",
        },
        surface: {
          DEFAULT: "#f8fafc",
          elevated: "#ffffff",
          muted: "#f1f5f9",
        },
        dark: {
          bg: "#0f172a",
          surface: "#0f172a",
          "surface-sidebar": "#1e293b",
          card: "#1e293b",
          "card-elevated": "#334155",
          border: "#475569",
          "border-muted": "#334155",
          input: "#334155",
          muted: "#64748b",
          accent: "#10b981",
        },
      },
      boxShadow: {
        "card": "0 1px 3px 0 rgb(0 0 0 / 0.04), 0 4px 12px -2px rgb(0 0 0 / 0.06)",
        "card-hover": "0 4px 12px -2px rgb(0 0 0 / 0.08), 0 12px 24px -4px rgb(0 0 0 / 0.08)",
        "glow": "0 0 0 1px rgb(255 255 255 / 0.5), 0 4px 24px -4px rgb(14 165 233 / 0.25)",
        "glow-primary": "0 0 0 1px rgb(16 185 129 / 0.4), 0 0 20px -2px rgb(16 185 129 / 0.35)",
        "inner-soft": "inset 0 1px 2px 0 rgb(255 255 255 / 0.6)",
      },
      animation: {
        "fade-in": "fadeIn 0.4s ease-out",
        "scale-in": "scaleIn 0.35s ease-out",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.96)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
      },
    },
  },
  plugins: [],
};
