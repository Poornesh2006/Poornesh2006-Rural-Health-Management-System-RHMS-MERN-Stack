import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiDownload } from "react-icons/fi";
import { BILL_TONES, BillDetails } from "../../components/billing/BillDetails";
import { UpiQr } from "../../components/billing/UpiQr";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Input, Select } from "../../components/ui/Input";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { downloadFile } from "../../utils/download";
import { formatRupees } from "../../utils/format";
import { n } from "../../utils/names";

/** One bill for staff: take a payment, download the receipt, or cancel it (admin). */
export function BillDialog({ bill, onClose, onChanged }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const [payment, setPayment] = useState({ amount: String(bill.due || ""), method: "cash", reference: "" });
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const open = ["unpaid", "partly_paid"].includes(bill.status);

  async function run(name, action, done) {
    setBusy(name);
    setError("");
    try {
      const response = await action();
      if (done) toast.success(done);
      if (response) {
        onChanged(response.data.data);
        setPayment({ amount: String(response.data.data.due || ""), method: "cash", reference: "" });
        setCancelling(false);
      }
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setBusy("");
    }
  }

  return (
    <Dialog
      description={`${n(bill.patientName)} · ${bill.patientId}`}
      footer={
        <>
          {user?.role === "admin" && open && !bill.paid && !cancelling ? (
            <Button className="sm:mr-auto" onClick={() => setCancelling(true)} variant="ghost">
              {t("billing.cancelBill")}
            </Button>
          ) : null}
          <Button loading={busy === "pdf"} onClick={() => run("pdf", () => downloadFile(`/billing/invoices/${bill.id}/pdf`, `${bill.invoiceNumber}.pdf`))} variant="secondary">
            <FiDownload aria-hidden="true" /> {t("bills.download")}
          </Button>
        </>
      }
      onClose={onClose}
      open
      size="lg"
      title={bill.invoiceNumber}
    >
      <div className="space-y-5">
        <Badge tone={BILL_TONES[bill.status]}>{t(`bills.status.${bill.status}`)}</Badge>
        {error ? (
          <p className="rounded-lg bg-danger-soft p-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <BillDetails bill={bill} />
        {open && !cancelling ? (
          <div className="grid gap-5 border-t border-line pt-5 md:grid-cols-2">
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                run("pay", () => api.post(`/billing/invoices/${bill.id}/payments`, { ...payment, amount: Number(payment.amount) }), t("billing.paymentSaved"));
              }}
            >
              <h3 className="font-semibold text-fg">{t("billing.takePayment")}</h3>
              <Input inputMode="decimal" label={t("billing.received")} max={bill.due} min={0.01} onChange={(event) => setPayment({ ...payment, amount: event.target.value })} required step="0.01" type="number" value={payment.amount} />
              <Select label={t("billing.method")} onChange={(event) => setPayment({ ...payment, method: event.target.value })} value={payment.method}>
                {["cash", "upi", "card", "insurance"].map((method) => (
                  <option key={method} value={method}>
                    {t(`bills.methods.${method}`)}
                  </option>
                ))}
              </Select>
              {payment.method !== "cash" ? <Input label={t("billing.reference")} maxLength={80} onChange={(event) => setPayment({ ...payment, reference: event.target.value })} value={payment.reference} /> : null}
              <Button className="w-full" loading={busy === "pay"} size="lg" type="submit">
                {t("billing.record", { amount: formatRupees(payment.amount) })}
              </Button>
            </form>
            {bill.upiLink ? <UpiQr bill={bill} /> : <p className="self-start rounded-lg bg-surface-muted p-4 text-sm text-fg-muted">{t("billing.noUpi")}</p>}
          </div>
        ) : null}
        {cancelling ? (
          <form
            className="space-y-3 border-t border-line pt-5"
            onSubmit={(event) => {
              event.preventDefault();
              run("cancel", () => api.post(`/billing/invoices/${bill.id}/cancel`, { reason }), t("billing.cancelled"));
            }}
          >
            <Input label={t("billing.cancelReason")} maxLength={200} minLength={3} onChange={(event) => setReason(event.target.value)} required value={reason} />
            <div className="flex flex-wrap gap-2">
              <Button loading={busy === "cancel"} type="submit" variant="danger">
                {t("billing.cancelBill")}
              </Button>
              <Button onClick={() => setCancelling(false)} variant="secondary">
                {t("billing.keepBill")}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </Dialog>
  );
}
