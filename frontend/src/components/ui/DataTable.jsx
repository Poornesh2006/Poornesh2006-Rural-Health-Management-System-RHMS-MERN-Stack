import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { cn } from "../../lib/cn";
import { EmptyState } from "./EmptyState";
import { SkeletonRows } from "./Skeleton";
import { n } from "../../utils/names";

/** Columns that hold a person's name (shown in both scripts in Tamil). */
const PERSON_FIELDS = new Set(["fullName", "patientName", "doctorName", "assignedToName", "headOfHousehold", "assignedHealthWorkerName", "createdByName"]);

/**
 * Responsive data table.
 *  - Desktop/tablet (md+): a normal table.
 *  - Phones: each row becomes a stacked card with "Label: value" lines.
 *
 * columns: [{ key, label, render?(value,row), hideOnMobile? }]
 */
export function DataTable({
  columns,
  rows = [],
  className,
  loading = false,
  emptyTitle = i18n.t("ui.emptyTitle"),
  emptyDescription = i18n.t("ui.emptyDescription"),
  emptyAction = null,
  getRowKey = (row, index) => row._id || row.id || index,
  caption,
}) {
  useTranslation(); // draws again when Tamil names arrive
  if (loading) {
    return <SkeletonRows className={className} rows={5} />;
  }

  if (!rows.length) {
    return <EmptyState action={emptyAction} className={className} description={emptyDescription} title={emptyTitle} />;
  }

  const cell = (column, row) => (typeof column.render === "function" ? column.render(row[column.key], row) : PERSON_FIELDS.has(column.key) ? n(row[column.key]) : row[column.key]);

  return (
    <div className={className}>
      {/* Table (md and up) */}
      <div className="hidden overflow-hidden rounded-xl border border-line bg-surface shadow-soft md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left">
            {caption ? <caption className="sr-only">{caption}</caption> : null}
            <thead className="bg-surface-muted">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-fg-muted" scope="col">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={getRowKey(row, index)} className="border-t border-line transition-colors hover:bg-surface-hover">
                  {columns.map((column) => (
                    <td key={column.key} className="px-4 py-3 align-middle text-sm text-fg">
                      {cell(column, row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stacked cards (phones) */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row, index) => (
          <li key={getRowKey(row, index)} className={cn("rounded-xl border border-line bg-surface p-4 shadow-soft")}>
            <dl className="space-y-2">
              {columns
                .filter((column) => !column.hideOnMobile)
                .map((column) => (
                  <div key={column.key} className="flex items-start justify-between gap-4 text-sm">
                    <dt className="max-w-[45%] shrink-0 text-fg-muted">{column.label}</dt>
                    <dd className="min-w-0 text-right text-fg">{cell(column, row)}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
