import { useTranslation } from "react-i18next";
import { currentLocale } from "../../i18n";
import { contextLabel, formatReading, formatWhen, statusLabel } from "./health-utils";

/*
 * A small, dependency-free SVG line chart for one measurement over a period.
 *   - BP: two lines (upper and lower number)
 *   - Sugar: one line per context (before food / after a meal / any time)
 *   - Others: one line
 * Dashed lines mark where "high" starts (and "low" for pulse/temperature).
 * Each dot is coloured by its status AND has a text tooltip, so colour is
 * never the only signal. Screen readers get a summary plus the list below.
 */

const WIDTH = 640;
const HEIGHT = 240;
const PAD = { top: 16, right: 12, bottom: 28, left: 40 };
const DAY = 24 * 60 * 60 * 1000;

const SERIES_COLOURS = ["var(--color-primary)", "var(--color-info)", "var(--color-accent)"];
const STATUS_COLOURS = { normal: "var(--color-success)", low: "var(--color-warning)", high: "var(--color-warning)", urgent: "var(--color-danger)" };

/** The lines to draw for a measurement, each with the readings and how to read a number. */
function seriesFor(metric, readings, t) {
  if (metric === "bp") {
    return [
      { key: "systolic", label: t("health.chart.upper"), points: readings.map((r) => ({ reading: r, y: r.systolic })) },
      { key: "diastolic", label: t("health.chart.lower"), points: readings.map((r) => ({ reading: r, y: r.diastolic })) },
    ];
  }
  if (metric === "sugar") {
    return ["fasting", "after_meal", "random"]
      .map((context) => ({
        key: context,
        label: contextLabel(context),
        points: readings.filter((r) => (r.context || "random") === context).map((r) => ({ reading: r, y: r.value })),
      }))
      .filter((series) => series.points.length);
  }
  return [{ key: metric, label: "", points: readings.map((r) => ({ reading: r, y: r.value })) }];
}

/** Reference lines (value + short label) from the server's ranges. */
function guidesFor(metric, ranges, t) {
  if (!ranges) return [];
  if (metric === "bp") {
    return [
      { y: ranges.bp.systolic.high, label: t("health.chart.highLine", { value: ranges.bp.systolic.high }) },
      { y: ranges.bp.diastolic.high, label: t("health.chart.highLine", { value: ranges.bp.diastolic.high }) },
    ];
  }
  if (metric === "sugar") {
    return [
      { y: ranges.sugar.fasting.high, label: t("health.chart.fastingHigh", { value: ranges.sugar.fasting.high }) },
      { y: ranges.sugar.after_meal.high, label: t("health.chart.mealHigh", { value: ranges.sugar.after_meal.high }) },
      { y: ranges.sugar.fasting.low, label: t("health.chart.lowLine", { value: ranges.sugar.fasting.low }) },
    ];
  }
  const range = ranges[metric];
  if (!range) return [];
  return [
    { y: range.high, label: t("health.chart.highLine", { value: range.high }) },
    { y: range.low, label: t("health.chart.lowLine", { value: range.low }) },
  ];
}

export function HealthChart({ metric, readings, ranges, days, from }) {
  const { t } = useTranslation();
  // Oldest first for drawing.
  const sorted = [...readings].sort((a, b) => new Date(a.takenAt) - new Date(b.takenAt));
  const series = seriesFor(metric, sorted, t);
  const guides = guidesFor(metric, ranges, t);

  const start = new Date(`${from}T00:00:00`).getTime();
  const end = start + days * DAY;
  const values = [...series.flatMap((s) => s.points.map((p) => p.y)), ...guides.map((g) => g.y)].filter((v) => v != null);
  const dataValues = series.flatMap((s) => s.points.map((p) => p.y));
  // Keep guides in view only when they are near the data (so weight-like scales stay readable).
  const dataMin = Math.min(...dataValues);
  const dataMax = Math.max(...dataValues);
  const spread = Math.max(dataMax - dataMin, 1);
  const near = values.filter((v) => v >= dataMin - spread * 1.5 && v <= dataMax + spread * 1.5);
  let min = Math.min(...near);
  let max = Math.max(...near);
  const pad = Math.max((max - min) * 0.12, metric === "temperature" ? 0.5 : 2);
  min -= pad;
  max += pad;

  const x = (time) => PAD.left + ((time - start) / (end - start)) * (WIDTH - PAD.left - PAD.right);
  const y = (value) => PAD.top + (1 - (value - min) / (max - min)) * (HEIGHT - PAD.top - PAD.bottom);

  // About 5 y-axis ticks on round numbers.
  const step = niceStep((max - min) / 5);
  const ticks = [];
  for (let value = Math.ceil(min / step) * step; value <= max; value += step) ticks.push(Math.round(value * 10) / 10);

  // X labels: each day for a week, otherwise ~6 evenly spaced dates.
  const labelEvery = days <= 7 ? 1 : Math.ceil(days / 6);
  const dayFormat = new Intl.DateTimeFormat(currentLocale(), days <= 7 ? { weekday: "short" } : { day: "numeric", month: "short" });
  const xLabels = [];
  for (let index = 0; index < days; index += labelEvery) xLabels.push(start + index * DAY + DAY / 2);

  const visibleGuides = guides.filter((guide) => guide.y - min > 0 && max - guide.y > 0);
  const latest = sorted[sorted.length - 1];
  const summary = t("health.chart.summary", { metric: t(`health.metrics.${metric}`), count: sorted.length, latest: formatReading(latest) });

  return (
    <figure className="space-y-2">
      <svg aria-label={summary} className="h-auto w-full" role="img" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {/* Grid and y-axis */}
        {ticks.map((tick) => (
          <g key={`tick-${tick}`}>
            <line stroke="var(--color-border)" strokeWidth="1" x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} />
            <text fill="var(--color-text-muted)" fontSize="11" textAnchor="end" x={PAD.left - 6} y={y(tick) + 4}>
              {tick}
            </text>
          </g>
        ))}

        {/* Where "high" / "low" begins */}
        {visibleGuides.map((guide) => (
            <g key={`guide-${guide.label}`}>
              <line stroke="var(--color-warning)" strokeDasharray="5 4" strokeWidth="1.25" x1={PAD.left} x2={WIDTH - PAD.right} y1={y(guide.y)} y2={y(guide.y)} />
              {/* Label sits just above the line, inside the chart, so longer (Tamil) text fits. */}
              <text fill="var(--color-warning)" fontSize="10" textAnchor="end" x={WIDTH - PAD.right - 2} y={y(guide.y) - 4}>
                {guide.label}
              </text>
            </g>
          ))}

        {/* X labels */}
        {xLabels.map((time) => (
          <text fill="var(--color-text-muted)" fontSize="11" key={`x-${time}`} textAnchor="middle" x={x(time)} y={HEIGHT - 8}>
            {dayFormat.format(new Date(time))}
          </text>
        ))}

        {/* Lines and dots */}
        {series.map((line, index) => {
          const colour = SERIES_COLOURS[index % SERIES_COLOURS.length];
          const path = line.points
            .map((point, i) => `${i ? "L" : "M"}${x(new Date(point.reading.takenAt).getTime()).toFixed(1)},${y(point.y).toFixed(1)}`)
            .join(" ");
          return (
            <g key={line.key}>
              {line.points.length > 1 ? <path d={path} fill="none" stroke={colour} strokeDasharray={index === 1 && metric === "sugar" ? "6 3" : undefined} strokeLinejoin="round" strokeWidth="2" /> : null}
              {line.points.map((point) => (
                <circle
                  cx={x(new Date(point.reading.takenAt).getTime())}
                  cy={y(point.y)}
                  fill={point.reading.status === "normal" ? colour : STATUS_COLOURS[point.reading.status]}
                  key={`${line.key}-${point.reading.id}`}
                  r={point.reading.status === "normal" ? 3.5 : 5}
                  stroke="var(--color-surface)"
                  strokeWidth="1.5"
                >
                  <title>{`${formatWhen(point.reading.takenAt)} · ${formatReading(point.reading)} · ${statusLabel(point.reading.status)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-secondary">
        {series.length > 1 || series[0]?.label
          ? series.map((line, index) => (
              <span className="inline-flex items-center gap-1.5" key={`legend-${line.key}`}>
                <span aria-hidden="true" className="inline-block h-0.5 w-4" style={{ background: SERIES_COLOURS[index % SERIES_COLOURS.length] }} />
                {line.label}
              </span>
            ))
          : null}
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLOURS.high }} />
          {t("health.chart.outsideRange")}
        </span>
        {guides.length ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block w-4 border-t border-dashed border-warning" />
            {t("health.chart.guideLegend")}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}

function niceStep(raw) {
  const power = 10 ** Math.floor(Math.log10(raw || 1));
  const scaled = raw / power;
  const nice = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10;
  return nice * power;
}
