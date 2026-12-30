import { useTranslation } from "react-i18next";
import { FiSmartphone } from "react-icons/fi";
import { formatRupees } from "../../utils/format";
import { PatientQrCode } from "../patients/PatientQrCode";
import { Button } from "../ui/Button";

/** Pay with any UPI app: a QR to scan, and on phones a button that opens the app. */
export function UpiQr({ bill }) {
  const { t } = useTranslation();
  if (!bill.upiLink) return null;
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-surface-muted p-4 text-center">
      <p className="font-semibold text-fg">{t("bills.payUpi", { amount: formatRupees(bill.due) })}</p>
      <PatientQrCode label={t("bills.upiQr", { number: bill.invoiceNumber })} size={180} value={bill.upiLink} />
      <a className="w-full sm:hidden" href={bill.upiLink}>
        <Button asChild className="w-full" size="lg">
          <FiSmartphone aria-hidden="true" /> {t("bills.openUpi")}
        </Button>
      </a>
      <p className="text-sm text-fg-muted">{t("bills.upiNote")}</p>
    </div>
  );
}
