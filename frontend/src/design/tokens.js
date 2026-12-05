/**
 * JS mirror of the design tokens for places that need a value in script
 * (charts, canvas, inline SVG). The source of truth is src/index.css —
 * prefer `var(--color-…)` strings so light/dark themes keep working.
 */
export const colorTokens = {
  primary: "var(--color-primary)",
  primarySoft: "var(--color-primary-soft)",
  accent: "var(--color-accent)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  danger: "var(--color-danger)",
  info: "var(--color-info)",
  text: "var(--color-text-primary)",
  textMuted: "var(--color-text-muted)",
  border: "var(--color-border)",
  surface: "var(--color-surface)",
};

/** Ordered series colours for charts (distinct, AA-contrast on white). */
export const chartPalette = ["#0f766e", "#0e7490", "#b45309", "#7c3aed", "#be123c", "#15803d", "#475569"];

export const spacingTokens = {
  page: "1.5rem",
  card: "1.25rem",
  gap: "1rem",
};
