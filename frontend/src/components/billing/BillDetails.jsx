import { useTranslation } from "react-i18next";
import { formatRupees, formatWhen } from "../../utils/format";

export const BILL_TONES = { paid: "success", partly_paid: "warning", unpaid: "danger", cancelled: "neutral" };

/** Items, totals and payments of one bill. */
export function BillDetails({ bill }) {
  const { t } = useTranslation();
  const line = (label, value, strong) => (
    <div className={`flex justify-between gap-4 ${strong ? "text-base font-bold text-fg" : "text-fg-secondary"}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
  return (
    <div className="space-y-4 text-sm">
      <ul className="divide-y divide-line">
        {bill.items.map((item, index) => (
          <li key={index} className="flex justify-between gap-4 py-2">
            <span className="min-w-0 break-words text-fg">
              {item.description}
              {item.quantity > 1 ? (
                <span className="text-fg-muted">
                  {" "}
                  × {item.quantity} ({formatRupees(item.unit)})
                </span>
              ) : null}
            </span>
            <span className="shrink-0 tabular-nums text-fg">{formatRupees(item.amount)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-line pt-3">
        {bill.discount ? line(bill.discountReason ? `${t("bills.discount")} (${bill.discountReason})` : t("bills.discount"), `− ${formatRupees(bill.discount)}`) : null}
        {line(t("bills.total"), formatRupees(bill.total), true)}
        {bill.paid ? line(t("bills.paid"), formatRupees(bill.paid)) : null}
        {bill.due ? line(t("bills.due"), formatRupees(bill.due), true) : null}
      </dl>
      {bill.payments.length ? (
        <div>
          <h3 className="font-semibold text-fg">{t("bills.payments")}</h3>
          <ul className="mt-1 space-y-1 text-fg-secondary">
            {bill.payments.map((payment) => (
              <li key={payment.receiptNumber}>
                {formatWhen(payment.paidAt)} · {formatRupees(payment.amount)} · {t(`bills.methods.${payment.method}`)}
                {payment.reference ? ` · ${payment.reference}` : ""} <span className="text-fg-muted">({payment.receiptNumber})</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {bill.cancelReason ? <p className="text-danger">{t("bills.cancelledBecause", { reason: bill.cancelReason })}</p> : null}
      {bill.notes ? <p className="text-fg-muted">{bill.notes}</p> : null}
    </div>
  );
}
