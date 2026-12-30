import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { FiCamera, FiCheckCircle, FiCreditCard, FiPrinter, FiSearch, FiUserPlus } from "react-icons/fi";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { Input, Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { codeLabel } from "../../i18n";
import { api } from "../../services/api";
import { clock } from "../../utils/time-slots";
import { NewBillDialog } from "../billing/NewBillDialog";
import { n } from "../../utils/names";
import { departmentName } from "../../utils/doctors";

// The code reader is a large download, fetched only when the camera is opened.
const QrScanner = lazy(() => import("../../components/reception/QrScanner").then((module) => ({ default: module.QrScanner })));

const PRIORITIES = ["normal", "senior_citizen", "pregnant", "child", "disability", "emergency"];

/** Front desk: scan the patient's card (or type an ID / phone), then give a token. */
export function CheckInPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [found, setFound] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [token, setToken] = useState(null);
  const [billFor, setBillFor] = useState(null);
  const doctors = useApi("/queue/doctors-today");
  const inputRef = useRef(null);

  async function lookup(value) {
    const text = value.trim();
    if (!text) return inputRef.current?.focus();
    setScanning(false);
    setBusy("lookup");
    setMessage("");
    setToken(null);
    try {
      const response = await api.get("/queue/lookup", { params: { code: text } });
      return setFound(response.data.data);
    } catch (error) {
      setFound(null);
      return setMessage(getErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  // Opened from another page with a patient already chosen: /check-in?patient=RPHC-…
  const linked = params.get("patient");
  useEffect(() => {
    if (!linked) return;
    setCode(linked);
    lookup(linked);
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked]);

  async function giveToken(name, action, person) {
    setBusy(name);
    try {
      const response = await action();
      const entry = response.data.data.queueEntry || response.data.data;
      setToken({ number: entry.displayToken, doctor: n(entry.doctorName), department: entry.department, person: n(person.fullName) });
      setFound(null);
      setCode("");
      doctors.reload({ quiet: true });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <Link to="/patients/register">
            <Button asChild variant="secondary">
              <FiUserPlus aria-hidden="true" /> {t("checkIn.newPatient")}
            </Button>
          </Link>
        }
        description={t("checkIn.description")}
        title={t("checkIn.title")}
      />

      <Card className="print:hidden">
        <form
          className="grid items-start gap-3 sm:grid-cols-[1fr_auto_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            lookup(code);
          }}
        >
          <Input ref={inputRef} autoComplete="off" autoFocus error={message} icon={FiSearch} label={t("checkIn.code")} onChange={(event) => setCode(event.target.value)} placeholder={t("checkIn.codeHint")} value={code} />
          <Button className="sm:mt-[1.625rem]" loading={busy === "lookup"} size="lg" type="submit">
            {t("checkIn.find")}
          </Button>
          <Button className="sm:mt-[1.625rem]" onClick={() => setScanning((current) => !current)} size="lg" variant="secondary">
            <FiCamera aria-hidden="true" /> {scanning ? t("checkIn.stopScan") : t("checkIn.scan")}
          </Button>
        </form>
        {scanning ? (
          <div className="mt-4">
            <Suspense fallback={<LoadingBlock />}>
              <QrScanner
                onCode={(value) => {
                  setCode(value);
                  lookup(value);
                }}
              />
            </Suspense>
          </div>
        ) : null}
      </Card>

      {token ? (
        <Card className="text-center" role="status">
          <FiCheckCircle aria-hidden="true" className="mx-auto text-success print:hidden" size={32} />
          <p className="mt-2 text-fg-secondary">{token.person}</p>
          <p className="ui-stat my-2 text-6xl font-bold text-primary">{token.number}</p>
          <p className="font-medium text-fg">
            {token.doctor} · {departmentName(token.department)}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2 print:hidden">
            <Button onClick={() => window.print()} size="lg" variant="secondary">
              <FiPrinter aria-hidden="true" /> {t("checkIn.print")}
            </Button>
            <Button
              onClick={() => {
                setToken(null);
                inputRef.current?.focus();
              }}
              size="lg"
            >
              {t("checkIn.next")}
            </Button>
          </div>
        </Card>
      ) : null}

      {(found || []).map((match) => (
        <Match key={match.patient.patientId} busy={busy} doctors={doctors.data || []} match={match} onBill={setBillFor} onToken={giveToken} />
      ))}

      {billFor ? <NewBillDialog onClose={() => setBillFor(null)} onCreated={() => setBillFor(null)} patient={billFor} /> : null}
    </div>
  );
}

function Match({ match, doctors, busy, onToken, onBill }) {
  const { t } = useTranslation();
  const { patient, appointments, tokens } = match;
  const [form, setForm] = useState({ doctorId: "", reason: "", priority: patient.age >= 60 ? "senior_citizen" : "normal" });
  const today = doctors.filter((doctor) => doctor.worksToday);

  return (
    <Card>
      <CardHeader
        action={
          <>
            <Link to={`/patients/${patient.patientId}`}>
              <Button asChild size="sm" variant="secondary">
                {t("checkIn.record")}
              </Button>
            </Link>
            <Button onClick={() => onBill(patient)} size="sm" variant="secondary">
              <FiCreditCard aria-hidden="true" /> {t("billing.new")}
            </Button>
          </>
        }
        description={[patient.patientId, patient.age != null ? t("profile.years", { count: patient.age }) : "", patient.phone, patient.village].filter(Boolean).join(" · ")}
        title={n(patient.fullName)}
      />
      <CardContent className="space-y-5">
        {patient.allergies.length ? <Badge tone="danger">{t("profile.allergiesList", { list: patient.allergies.join(", ") })}</Badge> : null}
        {tokens.map((item) => (
          <p key={item.token} className="rounded-lg bg-info-soft p-3 text-sm text-info">
            {t("checkIn.hasToken", { token: item.token, doctor: n(item.doctorName) || item.department })} ({codeLabel(item.status)})
          </p>
        ))}
        {appointments.map((item) => (
          <div key={item.id} className="flex flex-col gap-3 rounded-lg border border-primary bg-primary-soft p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-fg">
                {clock(item.startTime)} · {n(item.doctorName)}
              </p>
              <p className="text-sm text-fg-secondary">{[item.department, item.reason].filter(Boolean).join(" · ")}</p>
            </div>
            <Button loading={busy === item.id} onClick={() => onToken(item.id, () => api.post(`/appointments/${item.id}/check-in`, {}), patient)} size="lg">
              {t("checkIn.checkIn")}
            </Button>
          </div>
        ))}
        {tokens.length ? null : (
          <details open={!appointments.length}>
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-fg">{t("checkIn.walkIn")}</summary>
            <form
              className="mt-2 grid items-start gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                onToken(`walk-${patient.patientId}`, () => api.post("/queue/walk-in", { patientId: patient.patientId, ...form }), patient);
              }}
            >
              <Select label={t("checkIn.doctor")} onChange={(event) => setForm({ ...form, doctorId: event.target.value })} required value={form.doctorId}>
                <option value="">{today.length ? t("announce.choose") : t("checkIn.noDoctors")}</option>
                {today.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {n(doctor.name)} · {t("checkIn.waitingCount", { count: doctor.waiting })}
                  </option>
                ))}
              </Select>
              <Select label={t("checkIn.priority")} onChange={(event) => setForm({ ...form, priority: event.target.value })} value={form.priority}>
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {codeLabel(value)}
                  </option>
                ))}
              </Select>
              <Input label={t("checkIn.reason")} maxLength={200} minLength={3} onChange={(event) => setForm({ ...form, reason: event.target.value })} required value={form.reason} wrapperClassName="sm:col-span-2" />
              <Button className="w-full sm:col-span-2 sm:w-auto sm:justify-self-start" loading={busy === `walk-${patient.patientId}`} size="lg" type="submit">
                {t("checkIn.giveToken")}
              </Button>
            </form>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
