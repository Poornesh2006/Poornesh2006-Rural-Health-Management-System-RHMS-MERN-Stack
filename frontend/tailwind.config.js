/**
 * Tailwind is wired to the CSS variables in src/index.css so that utility
 * classes (bg-primary, text-muted, border-default …) and the light/dark
 * themes always share one palette.
 */
const v = (name) => `var(--${name})`;

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "Noto Sans Tamil", "Nirmala UI", "Segoe UI", "system-ui", "sans-serif"],
      },
      colors: {
        primary: { DEFAULT: v("color-primary"), hover: v("color-primary-hover"), soft: v("color-primary-soft") },
        accent: { DEFAULT: v("color-accent"), soft: v("color-accent-soft") },
        success: { DEFAULT: v("color-success"), soft: v("color-success-bg") },
        warning: { DEFAULT: v("color-warning"), soft: v("color-warning-bg") },
        danger: { DEFAULT: v("color-danger"), soft: v("color-danger-bg") },
        info: { DEFAULT: v("color-info"), soft: v("color-info-bg") },
        canvas: v("color-bg"),
        surface: { DEFAULT: v("color-surface"), hover: v("color-surface-hover"), muted: v("color-surface-muted"), active: v("color-surface-active") },
        line: { DEFAULT: v("color-border"), strong: v("color-border-strong") },
        fg: { DEFAULT: v("color-text-primary"), secondary: v("color-text-secondary"), muted: v("color-text-muted"), inverse: v("color-text-inverse") },
        // Legacy names still referenced by a few components.
        brand: { 50: v("color-primary-soft"), 100: v("color-primary-soft"), 500: v("color-primary"), 600: v("color-primary-hover"), 700: v("color-primary-hover") },
        ink: v("color-text-primary"),
      },
      // One radius scale: 8px for controls, 12px for cards and panels.
      // The larger legacy sizes are clamped so older markup stays consistent.
      borderRadius: {
        "2xl": "0.75rem",
        "3xl": "0.75rem",
        "4xl": "0.75rem",
      },
      boxShadow: {
        quiet: v("shadow-quiet"),
        soft: v("shadow-soft"),
        float: v("shadow-float"),
        panel: v("shadow-soft"),
      },
    },
  },
  plugins: [],
};
