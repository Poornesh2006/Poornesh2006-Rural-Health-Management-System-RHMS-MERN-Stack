import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiSearch, FiX } from "react-icons/fi";
import { useApi } from "../../hooks/useApi";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { n } from "../../utils/names";

/** Type a name, phone or patient ID and pick one person. value: { patientId, fullName, ... } | null */
export function PatientPicker({ value, onChange, error }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const { data, loading } = useApi(search.length >= 2 ? "/patients" : null, { search, limit: 6 });

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(text.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [text]);

  if (value) {
    return (
      <div>
        <p className="mb-1.5 text-sm font-medium text-fg">{t("picker.patient")}</p>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-line-strong bg-surface-muted px-3 py-1">
          <span className="min-w-0 text-sm">
            <span className="font-semibold text-fg">{n(value.fullName)}</span> <span className="text-fg-muted">{value.patientId}</span>
          </span>
          <Button aria-label={t("picker.change")} onClick={() => onChange(null)} size="icon" variant="ghost">
            <FiX aria-hidden="true" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Input autoComplete="off" error={error} icon={FiSearch} label={t("picker.patient")} onChange={(event) => setText(event.target.value)} placeholder={t("picker.hint")} required value={text} />
      {search.length >= 2 && !loading && data ? (
        <ul className="mt-1 divide-y divide-line rounded-lg border border-line">
          {data.items.map((patient) => (
            <li key={patient.patientId}>
              <button
                className="flex min-h-11 w-full flex-wrap items-center gap-x-2 px-3 py-2 text-left text-sm hover:bg-surface-hover"
                onClick={() => {
                  onChange(patient);
                  setText("");
                }}
                type="button"
              >
                <span className="font-semibold text-fg">{n(patient.fullName)}</span>
                <span className="text-fg-muted">
                  {patient.patientId} · {patient.phone}
                </span>
              </button>
            </li>
          ))}
          {data.items.length ? null : <li className="px-3 py-3 text-sm text-fg-muted">{t("picker.none")}</li>}
        </ul>
      ) : null}
    </div>
  );
}

/** The same picker for forms that only keep the patient ID. An emptied value clears the choice. */
export function PatientIdField({ value, onChange, error }) {
  const [patient, setPatient] = useState(null);
  const chosen = value ? (patient?.patientId === value ? patient : { patientId: value, fullName: "" }) : null;
  return (
    <PatientPicker
      error={error}
      onChange={(next) => {
        setPatient(next);
        onChange(next?.patientId || "");
      }}
      value={chosen}
    />
  );
}
