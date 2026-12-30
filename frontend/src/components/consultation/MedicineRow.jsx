import { useTranslation } from "react-i18next";
import { FiTrash2 } from "react-icons/fi";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/Input";
import { FOOD_OPTIONS, FORM_OPTIONS, SLOT_OPTIONS } from "../../utils/care-plan";
import { cn } from "../../lib/cn";

export const newMedicine = () => ({ key: `${Date.now()}-${Math.random()}`, name: "", strength: "", form: "tablet", dose: "1 tablet", slots: ["morning", "night"], foodTiming: "after_food", days: 5 });

/** How many to hand out: "1 tablet" twice a day for 5 days = 10. Syrups and creams: 1 pack. */
export function packQuantity(item) {
  const each = Number.parseFloat(item.dose);
  if (!["tablet", "capsule", "injection"].includes(item.form) || !(each > 0)) return 1;
  return Math.ceil(each * item.slots.length * Number(item.days || 1));
}

/** One medicine in the prescription. `stock` = the clinic's medicine list, offered while typing. */
export function MedicineRow({ item, number, stock, error, onChange, onRemove }) {
  const { t } = useTranslation();

  function chooseName(name) {
    const known = stock.find((medicine) => medicine.genericName.toLowerCase() === name.trim().toLowerCase());
    const form = known && FORM_OPTIONS.includes(known.dosageForm) ? known.dosageForm : item.form;
    onChange({ name, ...(known ? { strength: known.strength || item.strength, form, dose: form === item.form ? item.dose : t(`consult.doses.${form}`) } : {}) });
  }

  function toggle(slot) {
    onChange({ slots: item.slots.includes(slot) ? item.slots.filter((value) => value !== slot) : [...item.slots, slot] });
  }

  return (
    <li className="space-y-3 rounded-lg border border-line p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium text-fg">{t("consult.medicineNumber", { number })}</p>
        <Button aria-label={t("consult.removeMedicine", { number })} onClick={onRemove} size="icon" variant="ghost">
          <FiTrash2 aria-hidden="true" size={18} />
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <Input autoComplete="off" error={error} label={t("consult.name")} list="clinic-medicines" maxLength={120} onChange={(event) => chooseName(event.target.value)} value={item.name} />
        <Input label={t("consult.strength")} maxLength={40} onChange={(event) => onChange({ strength: event.target.value })} value={item.strength} />
        <Select label={t("consult.form")} onChange={(event) => onChange({ form: event.target.value, dose: t(`consult.doses.${event.target.value}`) })} value={item.form}>
          {FORM_OPTIONS.map((form) => (
            <option key={form} value={form}>
              {t(`consult.forms.${form}`)}
            </option>
          ))}
        </Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label={t("consult.dose")} maxLength={60} onChange={(event) => onChange({ dose: event.target.value })} value={item.dose} />
        <Select label={t("consult.food")} onChange={(event) => onChange({ foodTiming: event.target.value })} value={item.foodTiming}>
          {FOOD_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Input inputMode="numeric" label={t("consult.days")} max={180} min={1} onChange={(event) => onChange({ days: event.target.value })} type="number" value={item.days} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-fg">{t("consult.when")}</legend>
        <div className="flex flex-wrap gap-2">
          {SLOT_OPTIONS.map((slot) => {
            const chosen = item.slots.includes(slot.value);
            return (
              <button
                key={slot.value}
                aria-pressed={chosen}
                className={cn("tap rounded-lg border px-4 py-2 text-sm font-medium", chosen ? "border-primary bg-primary-soft text-primary" : "border-line-strong text-fg-secondary hover:bg-surface-hover")}
                onClick={() => toggle(slot.value)}
                type="button"
              >
                {slot.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    </li>
  );
}
