import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { formatDay } from "../../utils/format";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { EmptyState, ErrorState } from "../ui/EmptyState";
import { SkeletonRows } from "../ui/Skeleton";
import { getErrorMessage, useToast } from "../ui/Toast";
import { n } from "../../utils/names";

/** Admin: archived patient records, with a button to bring one back. */
export function ArchivedPatientsDialog({ onClose, onRestored }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, loading, error, reload } = useApi("/patients/archived");
  const [busy, setBusy] = useState("");

  async function restore(row) {
    setBusy(row.patientId);
    try {
      await api.post(`/patients/${row.patientId}/restore`);
      toast.success(t("archived.restored", { name: n(row.fullName) }));
      await reload({ quiet: true });
      onRestored();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy("");
    }
  }

  return (
    <Dialog description={t("archived.description")} onClose={onClose} open size="lg" title={t("archived.title")}>
      {loading && !data ? <SkeletonRows /> : null}
      {error ? <ErrorState description={error} onRetry={reload} /> : null}
      {data && !data.length ? <EmptyState compact title={t("archived.empty")} /> : null}
      <ul className="divide-y divide-line">
        {(data || []).map((row) => (
          <li key={row.patientId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <span>
              <span className="font-medium text-fg">{n(row.fullName)}</span>
              <span className="block text-fg-muted">
                {row.patientId} · {t("archived.on", { date: formatDay(row.archivedAt) })}
              </span>
            </span>
            <Button loading={busy === row.patientId} onClick={() => restore(row)} size="sm" variant="secondary">
              {t("archived.restore")}
            </Button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
