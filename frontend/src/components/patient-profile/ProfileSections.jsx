import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiAlertTriangle, FiCalendar, FiDownload, FiDroplet, FiFileText, FiMapPin, FiPhone, FiShield, FiUser } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { getErrorMessage, useToast } from "../ui/Toast";
import { downloadFile } from "../../utils/download";
import i18n, { currentLocale } from "../../i18n";
import { n } from "../../utils/names";


/*
 * Read-only sections of a patient's record, shared by the staff profile
 * page and the patient's own "My health record" page.
 */

const fmtDate = (value) => (value ? new Date(value).toLocaleDateString(currentLocale(), { day: "numeric", month: "short", year: "numeric" }) : "");
const cap = (text = "") => text.charAt(0).toUpperCase() + text.slice(1).replaceAll("_", " ");
/** A status / gender code in the current language ("partially_dispensed" -> "Partially dispensed"). */
const label = (group, code = "") => i18n.t(`profile.${group}.${code}`, { defaultValue: cap(code) });

const PRESCRIPTION_TONES = { fully_dispensed: "success", partially_dispensed: "warning", cancelled: "neutral" };
const FLAG_TONES = { high: "warning", low: "warning", critical: "danger", normal: "success" };

/** Builds a simple timeline when the API didn't send one (patient app). */
export function buildTimeline({ visits = [], prescriptions = [], labResults = [], vaccinations = [] }) {
  return [
    ...visits.map((visit) => ({ date: visit.visitDate, type: "visit", title: visit.diagnosis || i18n.t("profile.clinicVisit"), note: visit.complaint || "" })),
    ...prescriptions.map((item) => ({ date: item.issuedAt, type: "prescription", title: i18n.t("profile.prescriptionTitle", { number: item.prescriptionNumber }), note: i18n.t("profile.medicineCount", { count: item.items?.length || 0 }) })),
    ...labResults.map((result) => ({ date: result.updatedAt, type: "lab_result", title: i18n.t("profile.labResultTitle", { test: result.testName }), note: result.criticalFlag ? i18n.t("profile.needsAttention") : "" })),
    ...vaccinations.map((record) => ({ date: record.administeredDate, type: "vaccination", title: i18n.t("profile.vaccineDose", { vaccine: vaccineName(record), dose: record.doseNumber }), note: "" })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));
}

const vaccineName = (record) => record.vaccineName || record.vaccineRef?.vaccineName || i18n.t("profile.vaccine");

/** Name, ID, age/sex, village, phone, blood group and an allergies warning. */
export function ProfileHeader({ patient, actions }) {
  const { t } = useTranslation();
  const allergies = patient.medicalFlags?.allergies?.filter(Boolean) || [];
  const chronic = patient.medicalFlags?.chronicDiseases?.filter(Boolean) || [];
  const facts = [
    { icon: FiUser, text: [patient.age != null ? t("profile.years", { count: patient.age }) : "", patient.gender ? label("gender", patient.gender) : ""].filter(Boolean).join(" · ") },
    { icon: FiMapPin, text: [patient.address?.village, patient.address?.district].filter(Boolean).join(", ") },
    { icon: FiPhone, text: patient.phone },
    { icon: FiDroplet, text: patient.bloodGroup ? t("profile.bloodGroup", { group: patient.bloodGroup }) : "" },
  ].filter((fact) => fact.text);

  return (
    <Card>
      <CardContent className="mt-0 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="ui-heading">{n(patient.fullName)}</h1>
            <Badge tone="neutral">{patient.patientId}</Badge>
            {patient.status && patient.status !== "active" ? <Badge tone="warning">{label("status", patient.status)}</Badge> : null}
            {patient.registeredBy === "family" ? (
              <Badge tone="info" title={t("profile.addedByFamilyHint")}>
                {t("profile.addedByFamily")}
              </Badge>
            ) : null}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-secondary">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5">
                <Icon aria-hidden="true" size={14} />
                {text}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {allergies.length ? (
              <Badge tone="danger">
                <FiAlertTriangle aria-hidden="true" size={12} /> {t("profile.allergiesList", { list: allergies.join(", ") })}
              </Badge>
            ) : (
              <Badge tone="success">{t("profile.noAllergies")}</Badge>
            )}
            {chronic.map((item) => (
              <Badge key={item} tone="warning">
                {item}
              </Badge>
            ))}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-line p-4">
      <p className="text-sm text-fg-muted">{label}</p>
      <p className="ui-stat mt-1 text-2xl font-semibold text-fg">{value}</p>
    </div>
  );
}

export function OverviewSection({ record, timeline, aside }) {
  const { t } = useTranslation();
  const items = (timeline?.length ? timeline : buildTimeline(record)).slice(0, 8);
  const lastVisit = record.visits?.[0];
  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Stat label={t("profile.visits")} value={record.visits?.length || 0} />
          <Stat label={t("profile.prescriptions")} value={record.prescriptions?.length || 0} />
          <Stat label={t("profile.labResults")} value={record.labResults?.length || 0} />
          <Stat label={t("profile.vaccinations")} value={record.vaccinations?.length || 0} />
        </div>
        <Card>
          <CardHeader title={t("profile.recentActivity")} />
          <CardContent>
            {items.length ? (
              <ol className="space-y-4">
                {items.map((event, index) => (
                  <li key={`${event.type}-${event.date}-${index}`} className="flex gap-3">
                    <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                    <div>
                      <p className="text-xs text-fg-muted">{fmtDate(event.date)}</p>
                      <p className="font-medium text-fg">{event.title}</p>
                      {event.note ? <p className="text-sm text-fg-secondary">{event.note}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState compact description={t("profile.nothingYetHint")} title={t("profile.nothingYet")} />
            )}
          </CardContent>
        </Card>
      </div>
      <div className="space-y-6">
        {lastVisit ? (
          <Card>
            <CardHeader description={`${fmtDate(lastVisit.visitDate)}${lastVisit.doctorName ? ` · ${n(lastVisit.doctorName)}` : ""}`} title={t("profile.lastVisit")} />
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium text-fg">{lastVisit.diagnosis || t("profile.noDiagnosis")}</p>
              {lastVisit.complaint ? <p className="text-fg-secondary">{lastVisit.complaint}</p> : null}
              {lastVisit.advice ? <p className="text-fg-secondary">{t("profile.advice")}: {lastVisit.advice}</p> : null}
            </CardContent>
          </Card>
        ) : null}
        {aside}
      </div>
    </div>
  );
}

function TagList({ title, items, tone = "neutral", empty }) {
  const list = (items || []).filter(Boolean);
  return (
    <div>
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {list.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {list.map((item) => (
            <Badge key={item} tone={tone}>
              {item}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="mt-1 text-sm text-fg-muted">{empty}</p>
      )}
    </div>
  );
}

export function MedicalHistorySection({ patient, vaccinations = [] }) {
  const { t } = useTranslation();
  const flags = patient.medicalFlags || {};
  const vitals = patient.vitals || {};
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title={t("profile.medicalHistory")} />
        <CardContent className="space-y-5">
          <TagList empty={t("profile.noAllergies")} items={flags.allergies} title={t("profile.allergies")} tone="danger" />
          <TagList empty={t("profile.noneRecorded")} items={flags.chronicDiseases} title={t("profile.chronic")} tone="warning" />
          <TagList empty={t("profile.noneRecorded")} items={flags.medicalHistory} title={t("profile.pastIllness")} />
          <TagList empty={t("profile.noneRecorded")} items={flags.currentMedications} title={t("profile.otherMedicines")} />
          {patient.disability ? <TagList items={[patient.disability]} title={t("profile.disability")} /> : null}
        </CardContent>
      </Card>
      <div className="space-y-6">
        <Card>
          <CardHeader title={t("profile.measurements")} />
          <CardContent className="grid grid-cols-3 gap-3">
            <Stat label={t("profile.height")} value={vitals.heightCm ? `${vitals.heightCm} cm` : "—"} />
            <Stat label={t("profile.weight")} value={vitals.weightKg ? `${vitals.weightKg} kg` : "—"} />
            <Stat label={t("profile.bmi")} value={vitals.bmi || "—"} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader title={t("profile.vaccinations")} />
          <CardContent>
            {vaccinations.length ? (
              <ul className="divide-y divide-line">
                {vaccinations.map((record, index) => (
                  <li key={record.certificateNumber || index} className="flex items-start justify-between gap-3 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <FiShield aria-hidden="true" className="text-primary" size={14} />
                      <span>
                        <span className="font-medium text-fg">{vaccineName(record)}</span> · {t("profile.dose", { dose: record.doseNumber })}
                      </span>
                    </span>
                    <span className="text-right text-fg-muted">
                      {fmtDate(record.administeredDate)}
                      {record.nextDoseDate ? <span className="block text-xs">{t("profile.nextDose")}: {fmtDate(record.nextDoseDate)}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">{t("profile.noVaccinations")}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function VisitsSection({ visits = [] }) {
  const { t } = useTranslation();
  if (!visits.length) return <EmptyState description={t("profile.noVisitsHint")} title={t("profile.noVisits")} />;
  return (
    <Card>
      <CardHeader title={t("profile.visitHistory")} />
      <CardContent>
        <ul className="divide-y divide-line">
          {visits.map((visit) => (
            <li key={visit.visitId} className="space-y-1 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-medium text-fg">
                  <FiCalendar aria-hidden="true" size={14} />
                  {fmtDate(visit.visitDate)}
                  {visit.doctorName ? <span className="font-normal text-fg-muted">· {n(visit.doctorName)}</span> : null}
                </p>
                <Badge tone={visit.visitStatus === "completed" ? "success" : "info"}>{label("status", visit.visitStatus)}</Badge>
              </div>
              <p className="text-sm text-fg">{visit.diagnosis || visit.provisionalDiagnosis || t("profile.noDiagnosis")}</p>
              {visit.complaint ? <p className="text-sm text-fg-secondary">{t("profile.complaint")}: {visit.complaint}</p> : null}
              {visit.advice ? <p className="text-sm text-fg-secondary">{t("profile.advice")}: {visit.advice}</p> : null}
              {visit.vitals?.bloodPressure || visit.vitals?.temperatureC ? (
                <p className="text-xs text-fg-muted">
                  {[visit.vitals.bloodPressure && `${t("profile.bp")} ${visit.vitals.bloodPressure}`, visit.vitals.temperatureC && `${t("profile.temp")} ${visit.vitals.temperatureC} °C`, visit.vitals.pulse && `${t("profile.pulse")} ${visit.vitals.pulse}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
              {visit.followUpDate ? <p className="text-xs text-fg-muted">{t("profile.followUp")}: {fmtDate(visit.followUpDate)}</p> : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** pdfUrl(number): address of the printable prescription. */
export function PrescriptionsSection({ prescriptions = [], pdfUrl }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState("");

  async function download(number) {
    setBusy(number);
    try {
      await downloadFile(pdfUrl(number), `${number}.pdf`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  if (!prescriptions.length) return <EmptyState description={t("profile.noPrescriptionsHint")} title={t("profile.noPrescriptions")} />;
  return (
    <Card>
      <CardHeader title={t("profile.prescriptions")} />
      <CardContent>
        <ul className="space-y-4">
          {prescriptions.map((prescription) => (
            <li key={prescription.prescriptionNumber} className="rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-medium text-fg">
                  <FiFileText aria-hidden="true" size={14} />
                  {prescription.prescriptionNumber}
                  <span className="font-normal text-fg-muted">
                    · {fmtDate(prescription.issuedAt)}
                    {prescription.doctorName ? ` · ${n(prescription.doctorName)}` : ""}
                  </span>
                </p>
                <Badge tone={PRESCRIPTION_TONES[prescription.status] || "info"}>{label("status", prescription.status)}</Badge>
              </div>
              {prescription.items?.length ? (
                <ul className="mt-2 space-y-1 text-sm">
                  {prescription.items.map((item, index) => (
                    <li key={`${item.name}-${index}`}>
                      <span className="font-medium text-fg">
                        {item.name} {item.strength}
                      </span>
                      <span className="text-fg-secondary"> — {[item.dose, item.frequency, item.duration].filter(Boolean).join(", ")}</span>
                      {item.instructions ? <span className="block text-xs text-fg-muted">{item.instructions}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              {pdfUrl ? (
                <Button className="mt-3" loading={busy === prescription.prescriptionNumber} onClick={() => download(prescription.prescriptionNumber)} size="sm" variant="secondary">
                  <FiDownload aria-hidden="true" /> {t("profile.downloadPrescription")}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function LabResultsSection({ labResults = [] }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader description={t("profile.labHint")} title={t("profile.labResults")} />
      <CardContent>
        {labResults.length ? (
          <ul className="divide-y divide-line">
            {labResults.map((result, index) => (
              <li key={`${result.testName}-${index}`} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-fg">{result.testName}</p>
                  <span className="flex items-center gap-2 text-xs text-fg-muted">
                    {fmtDate(result.updatedAt)}
                    {result.criticalFlag ? <Badge tone="danger">{t("profile.needsAttention")}</Badge> : null}
                  </span>
                </div>
                {result.parameters?.length ? (
                  <ul className="text-sm">
                    {result.parameters.map((parameter) => (
                      <li key={parameter.name} className="flex flex-wrap gap-x-2">
                        <span className="text-fg-secondary">{parameter.name}:</span>
                        <span className="font-medium text-fg">
                          {parameter.value} {parameter.unit}
                        </span>
                        {parameter.referenceRange ? <span className="text-xs text-fg-muted">({t("profile.normalRange", { range: parameter.referenceRange })})</span> : null}
                        {FLAG_TONES[parameter.flag] && parameter.flag !== "normal" ? <Badge tone={FLAG_TONES[parameter.flag]}>{label("flag", parameter.flag)}</Badge> : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {result.interpretation ? <p className="text-sm text-fg-secondary">{result.interpretation}</p> : null}
                {result.reviewNote ? <p className="text-sm text-fg-secondary">{t("profile.doctorNote")}: {result.reviewNote}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">{t("profile.noLabResults")}</p>
        )}
      </CardContent>
    </Card>
  );
}
