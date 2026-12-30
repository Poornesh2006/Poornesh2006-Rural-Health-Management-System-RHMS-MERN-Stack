import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { PatientPicker } from "../../components/patients/PatientPicker";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Input, Select } from "../../components/ui/Input";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { formatRupees } from "../../utils/format";

const blank = () => ({ key: crypto.randomUUID?.() || String(Math.random()), description: "", quantity: 1, price: "" });

/** Make a bill: patient, items (from the price list or typed), discount. */
export function NewBillDialog({ patient: startPatient = null, onClose, onCreated }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { data: prices } = useApi("/billing/prices");
  const [patient, setPatient] = useState(startPatient);
  const [items, setItems] = useState([blank()]);
  const [discount, setDiscount] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const active = (prices || []).filter((row) => row.activeStatus);
  const change = (key, patch) => setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  const subtotal = items.reduce((sum, item) => sum + Math.round(Number(item.price || 0) * 100) * Number(item.quantity || 0), 0) / 100;
  const total = Math.max(0, subtotal - Number(discount || 0));

  function addFromList(id) {
    const row = active.find((item) => item.id === id);
    if (!row) return;
    const next = { ...blank(), description: row.name, price: row.price };
    setItems((current) => [...current.filter((item) => item.description || item.price !== ""), next]);
  }

  async function submit(event) {
    event.preventDefault();
    const filled = items.filter((item) => item.description.trim() || item.price !== "");
    const found = {};
    if (!patient) found.patientId = t("billing.need.patient");
    const isComplete = (item) => item.description.trim().length >= 2 && item.price !== "" && Number(item.price) >= 0 && Number(item.quantity) >= 1;
    if (!filled.length || !filled.every(isComplete)) found.items = t("billing.need.items");
    if (Number(discount || 0) > subtotal) found.discount = t("billing.need.discount");
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const response = await api.post("/billing/invoices", {
        patientId: patient.patientId,
        items: filled.map(({ description, quantity, price }) => ({ description, quantity: Number(quantity), price: Number(price) })),
        discount: Number(discount || 0),
        discountReason,
      });
      toast.success(t("billing.created", { number: response.data.data.invoiceNumber }));
      onCreated(response.data.data);
    } catch (error) {
      setErrors(serverFieldErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      footer={
        <>
          <p className="mr-auto self-center text-lg font-bold text-fg">
            {t("bills.total")}: <span className="tabular-nums">{formatRupees(total)}</span>
          </p>
          <Button onClick={onClose} variant="secondary">
            {t("common.cancel")}
          </Button>
          <Button form="new-bill-form" loading={saving} type="submit">
            {t("billing.create")}
          </Button>
        </>
      }
      onClose={onClose}
      open
      size="lg"
      title={t("billing.new")}
    >
      <form className="space-y-5" id="new-bill-form" noValidate onSubmit={submit}>
        <PatientPicker error={errors.patientId} onChange={setPatient} value={patient} />

        <Select label={t("billing.fromList")} onChange={(event) => addFromList(event.target.value)} value="">
          <option value="">{t("billing.chooseService")}</option>
          {active.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name} — {formatRupees(row.price)}
            </option>
          ))}
        </Select>

        <fieldset>
          <legend className="text-sm font-medium text-fg">{t("billing.items")}</legend>
          <ul className="mt-2 space-y-3">
            {items.map((item, index) => (
              <li key={item.key} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_5rem_7rem_auto] sm:border-0 sm:p-0">
                <Input label={t("billing.item", { number: index + 1 })} maxLength={160} onChange={(event) => change(item.key, { description: event.target.value })} value={item.description} wrapperClassName="col-span-3 sm:col-span-1" />
                <Input inputMode="numeric" label={t("billing.quantity")} max={999} min={1} onChange={(event) => change(item.key, { quantity: event.target.value })} type="number" value={item.quantity} />
                <Input inputMode="decimal" label={t("billing.price")} min={0} onChange={(event) => change(item.key, { price: event.target.value })} step="0.01" type="number" value={item.price} />
                <Button aria-label={t("billing.removeItem", { number: index + 1 })} disabled={items.length === 1} onClick={() => setItems((current) => current.filter((row) => row.key !== item.key))} size="icon" variant="ghost">
                  <FiTrash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          {errors.items ? (
            <p className="mt-2 text-sm text-danger" role="alert">
              {errors.items}
            </p>
          ) : null}
          <Button className="mt-3" onClick={() => setItems((current) => [...current, blank()])} size="sm" variant="outline">
            <FiPlus aria-hidden="true" /> {t("billing.addItem")}
          </Button>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input error={errors.discount} inputMode="decimal" label={`${t("bills.discount")} (₹)`} min={0} onChange={(event) => setDiscount(event.target.value)} step="0.01" type="number" value={discount} />
          {Number(discount) > 0 ? <Input label={t("billing.discountReason")} maxLength={160} onChange={(event) => setDiscountReason(event.target.value)} value={discountReason} /> : null}
        </div>
      </form>
    </Dialog>
  );
}
