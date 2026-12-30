import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiDownload, FiFileText } from "react-icons/fi";
import { BILL_TONES, BillDetails } from "../../components/billing/BillDetails";
import { UpiQr } from "../../components/billing/UpiQr";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { PageHeader } from "../../components/ui/PageHeader";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { downloadFile } from "../../utils/download";
import { formatDay, formatRupees } from "../../utils/format";

/** The patient's own bills: see, pay by UPI, download the receipt. */
export function PatientBillsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, loading, error, reload } = useApi("/me/bills");
  const [busy, setBusy] = useState("");

  async function download(bill) {
    setBusy(bill.id);
    try {
      await downloadFile(`/me/bills/${bill.id}/pdf`, `${bill.invoiceNumber}.pdf`);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader description={t("bills.description")} title={t("bills.title")} />
      {loading && !data ? <SkeletonRows /> : null}
      {error ? <ErrorState description={error} onRetry={reload} /> : null}
      {data && !data.length ? <EmptyState description={t("bills.emptyHint")} icon={FiFileText} title={t("bills.empty")} /> : null}
      <ul className="space-y-4">
        {(data || []).map((bill) => (
          <Card key={bill.id} as="li">
            <details open={bill.due > 0}>
              <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="font-semibold text-fg">{formatDay(bill.issuedAt)}</span>
                  <span className="block text-sm text-fg-muted">{bill.invoiceNumber}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-bold tabular-nums text-fg">{formatRupees(bill.total)}</span>
                  <Badge tone={BILL_TONES[bill.status]}>{t(`bills.status.${bill.status}`)}</Badge>
                </span>
              </summary>
              <div className="mt-4 space-y-4 border-t border-line pt-4">
                <BillDetails bill={bill} />
                <UpiQr bill={bill} />
                {bill.due && !bill.upiLink ? <p className="text-sm text-fg-muted">{t("bills.payAtDesk")}</p> : null}
                <Button className="w-full sm:w-auto" loading={busy === bill.id} onClick={() => download(bill)} size="lg" variant="secondary">
                  <FiDownload aria-hidden="true" /> {t("bills.download")}
                </Button>
              </div>
            </details>
          </Card>
        ))}
      </ul>
    </div>
  );
}
