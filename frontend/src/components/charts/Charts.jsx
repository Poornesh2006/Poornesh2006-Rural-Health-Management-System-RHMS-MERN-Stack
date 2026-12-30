import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/cn";
import { formatNumber } from "../../utils/format";

/*
 * Two small charts without a library.
 *   ColumnChart: something counted per day or hour. Hover, tap or use the
 *     arrow keys to read one column; "Show as table" lists every number.
 *   BarList: names with a number, longest first.
 */

/** 0 and a round number at or above the highest value. */
function niceMax(value) {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 4, 5, 10].map((factor) => factor * step).find((candidate) => candidate >= value);
}

/** data: [{ key, label, value, second? }]. `secondLabel` turns it into two series (good and failed). */
export function ColumnChart({ data = [], title, seriesLabel, secondLabel, format = formatNumber }) {
  const { t } = useTranslation();
  const [active, setActive] = useState(null);
  const max = niceMax(Math.max(...data.map((item) => item.value + (item.second || 0)), 0));
  const shown = active == null ? null : data[active];
  const every = Math.ceil(data.length / 7); // at most 7 date labels; phones show every other one

  function onKeyDown(event) {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive((current) => Math.min(Math.max((current ?? (move > 0 ? -1 : data.length)) + move, 0), data.length - 1));
  }

  return (
    <figure>
      <div className="flex min-h-6 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {secondLabel ? (
          <>
            <Key color="var(--chart-1)" label={seriesLabel} />
            <Key color="var(--chart-bad)" label={secondLabel} />
          </>
        ) : null}
        <p aria-live="polite" className="ml-auto text-fg-secondary">
          {shown ? (
            <>
              {shown.label}: <strong className="text-fg">{format(shown.value)}</strong>
              {secondLabel ? ` · ${secondLabel}: ${format(shown.second)}` : ""}
            </>
          ) : null}
        </p>
      </div>
      <div className="mt-2 flex gap-2">
        <div aria-hidden="true" className="flex h-44 flex-col justify-between text-right text-xs tabular-nums text-fg-muted">
          <span className="-mt-2">{format(max)}</span>
          <span>{format(max / 2)}</span>
          <span className="-mb-2">0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div
            aria-label={`${title}. ${t("charts.keys")}`}
            className="relative flex h-44 items-end border-b border-line-strong bg-[linear-gradient(var(--color-border),var(--color-border)),linear-gradient(var(--color-border),var(--color-border))] bg-[length:100%_1px] bg-[position:0_0,0_50%] bg-no-repeat"
            onBlur={() => setActive(null)}
            onKeyDown={onKeyDown}
            onMouseLeave={() => setActive(null)}
            role="group"
            tabIndex={0}
          >
            {data.map((item, index) => (
              <div
                key={item.key}
                className={cn("flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-[2px] px-px", active === index && "bg-[var(--color-surface-hover)]")}
                onClick={() => setActive(index)}
                onMouseEnter={() => setActive(index)}
              >
                {item.second ? <span className="w-full max-w-6 rounded-t" style={{ height: `${(item.second / max) * 100}%`, background: "var(--chart-bad)" }} /> : null}
                {item.value ? <span className={cn("w-full max-w-6", !item.second && "rounded-t")} style={{ height: `${(item.value / max) * 100}%`, background: "var(--chart-1)" }} /> : null}
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="mt-1 flex text-xs text-fg-muted">
            {data.map((item, index) => (
              <span key={item.key} className="relative h-4 min-w-0 flex-1">
                {index % every === 0 ? <span className={cn("absolute whitespace-nowrap", data.length > 7 && index % (every * 2) !== 0 && "hidden sm:inline", data.length <= 7 ? "left-1/2 -translate-x-1/2" : "left-0")}>{item.short || item.label}</span> : null}
              </span>
            ))}
          </div>
        </div>
      </div>
      <TableView columns={[title, seriesLabel || t("charts.value"), secondLabel].filter(Boolean)} rows={data.map((item) => [item.label, format(item.value), ...(secondLabel ? [format(item.second)] : [])])} />
    </figure>
  );
}

const Key = ({ color, label }) => (
  <span className="flex items-center gap-1.5 text-fg-secondary">
    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
    {label}
  </span>
);

function TableView({ columns, rows }) {
  const { t } = useTranslation();
  return (
    <details className="mt-3 text-sm">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-primary">{t("charts.table")}</summary>
      <div className="max-h-64 overflow-y-auto">
        <table className="w-full text-left">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column} className="border-b border-line py-1 pr-3 font-medium text-fg-muted" scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, index) => (
                  <td key={index} className="border-b border-line py-1 pr-3 tabular-nums text-fg">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** items: [{ name, value, note? }] */
export function BarList({ items = [], format = formatNumber }) {
  const max = Math.max(...items.map((item) => item.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.name} className="text-sm">
          <div className="flex justify-between gap-3">
            <span className="min-w-0 break-words text-fg">{item.name}</span>
            <span className="shrink-0 font-semibold tabular-nums text-fg">
              {format(item.value)}
              {item.note ? <span className="font-normal text-fg-muted"> {item.note}</span> : null}
            </span>
          </div>
          <div aria-hidden="true" className="mt-1 h-2 rounded-r bg-surface-muted">
            <div className="h-2 rounded-r" style={{ width: `${(item.value / max) * 100}%`, background: "var(--chart-1)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
