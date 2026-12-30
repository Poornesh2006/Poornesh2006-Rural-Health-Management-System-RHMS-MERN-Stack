import { useCallback, useEffect, useMemo, useState } from "react";
import { Dialog } from "../../components/ui/Dialog";
import { ArchivedPatientsDialog } from "../../components/patients/ArchivedPatientsDialog";
import { useAuth } from "../../context/AuthContext";
import { ClinicLine } from "../../components/patients/ClinicLine";
import { n } from "../../utils/names";
import { PatientQrCode } from "../../components/patients/PatientQrCode";
import { Link, useLocation } from "react-router-dom";
import { FiMapPin, FiSearch, FiX } from "react-icons/fi";
import { GiPill } from "react-icons/gi";
import { api } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Badge } from "../../components/ui/Badge";
import { FloatingActionButton } from "../../components/ui/FloatingActionButton";
import { Input, Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { Pagination } from "../../components/ui/Pagination";
import { canAccess, screens } from "../../config/navigation";
import { offlineDb } from "../../services/offline-db";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale, tr, codeLabel } from "../../i18n";

const PAGE_SIZE = 15;
const EMPTY_FILTERS = { search: "", village: "", gender: "", ageGroup: "", hasActiveMedicines: "" };

function getRiskTone(chronicDiseases = []) {
  if (chronicDiseases.length >= 2) return { get label() { return tr("patientsStaff.high"); }, tone: "danger" };
  if (chronicDiseases.length === 1) return { get label() { return tr("patientsStaff.moderate"); }, tone: "warning" };
  return { get label() { return tr("patientsStaff.low"); }, tone: "info" };
}

/**
 * Patient registry: search by name / phone / ID, filter by village, gender,
 * age group and "on medicines", with pagination. The last page loaded is
 * cached for offline viewing.
 */
export function PatientListPage() {
  const location = useLocation();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [typed, setTyped] = useState({ search: "", village: "" }); // debounced text fields
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const { user } = useAuth();
  const canRegister = canAccess(screens.registerPatient, user?.role);
  const [showArchived, setShowArchived] = useState(false);
  const [qrPatient, setQrPatient] = useState(null); // patient whose card QR is shown

  // Wait for typing to pause before searching.
  useEffect(() => {
    const timer = setTimeout(() => setTyped({ search: filters.search.trim(), village: filters.village.trim() }), 350);
    return () => clearTimeout(timer);
  }, [filters.search, filters.village]);

  // Any filter change goes back to page 1.
  useEffect(() => setPage(1), [typed, filters.gender, filters.ageGroup, filters.hasActiveMedicines]);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/patients", {
        params: {
          page,
          limit: PAGE_SIZE,
          search: typed.search || undefined,
          village: typed.village || undefined,
          gender: filters.gender || undefined,
          ageGroup: filters.ageGroup || undefined,
          hasActiveMedicines: filters.hasActiveMedicines || undefined,
        },
      });
      const { items, pagination } = response.data.data;
      setData({ items, total: pagination.total });
      setOffline(false);
      await offlineDb.set("cachedPatients", "patient-list", items);
    } catch {
      setData({ items: (await offlineDb.get("cachedPatients", "patient-list")) || [], total: 0 });
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, [page, typed, filters.gender, filters.ageGroup, filters.hasActiveMedicines]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const setFilter = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  const hasFilters = Object.values(filters).some(Boolean);

  const rows = useMemo(
    () =>
      data.items.map((patient) => ({
        id: patient.patientId,
        name: patient.fullName,
        phone: patient.phone,
        patientId: patient.patientId,
        village: patient.address?.village || "—",
        age: patient.age ?? "—",
        gender: patient.gender,
        lastVisit: patient.updatedAt ? new Date(patient.updatedAt).toLocaleDateString(currentLocale()) : tr("patientsStaff.new"),
        status: patient.status,
        onMedicines: patient.hasActiveMedicines,
        risk: getRiskTone(patient.medicalFlags?.chronicDiseases || []),
        qrCodeValue: patient.qrCodeValue,
      })),
    [data.items],
  );

  const columns = [
    {
      key: "name",
      get label() { return tr("patientsStaff.patient"); },
      render: (value, row) => (
        <Link className="font-medium text-primary hover:underline" to={`/patients/${row.patientId}`}>
          {n(value)}
          <span className="block text-xs font-normal text-fg-muted">
            {row.patientId} · {row.phone}
          </span>
        </Link>
      ),
    },
    { key: "age", get label() { return tr("patientsStaff.age"); }, render: (value, row) => <span className="capitalize">{value} {row.gender ? `· ${row.gender}` : ""}</span> },
    { key: "village", get label() { return tr("patientsStaff.village"); } },
    { key: "lastVisit", get label() { return tr("patientsStaff.lastActivity"); } },
    {
      key: "status",
      get label() { return tr("patientsStaff.status"); },
      render: (value, row) => (
        <span className="flex flex-wrap gap-1">
          <Badge tone={value === "archived" ? "danger" : "success"}>{codeLabel(value)}</Badge>
          {row.onMedicines ? (
            <Badge tone="brand">
              <GiPill aria-hidden="true" className="mr-1 inline" size={12} />
              {tr("patientsStaff.medicines")}
            </Badge>
          ) : null}
        </span>
      ),
    },
    { key: "risk", get label() { return tr("patientsStaff.risk"); }, render: (value) => <Badge tone={value.tone}>{value.label}</Badge> },
    {
      key: "actions",
      get label() { return tr("patientsStaff.actions"); },
      render: (_value, row) => (
        <div className="flex flex-wrap gap-2">
          <Link to={`/patients/${row.patientId}`}>
            <Button asChild size="sm" variant="secondary">
              {tr("patientsStaff.view")}
            </Button>
          </Link>
          {row.qrCodeValue ? (
            <Button onClick={() => setQrPatient(row)} size="sm" variant="ghost">
              {tr("patientsStaff.qr")}
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <>
            {user?.role === "admin" ? (
              <Button onClick={() => setShowArchived(true)} size="lg" variant="secondary">
                {tr("archived.title")}
              </Button>
            ) : null}
            {canRegister ? (
              <Link to="/patients/register">
                <Button asChild size="lg">
                  {tr("patientsStaff.registerPatient")}
                </Button>
              </Link>
            ) : null}
          </>
        }
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={tr("patientsStaff.searchFilterRegisteredPatients")}
        title={tr("patientsStaff.patients")}
      />

      <Card>
        <CardHeader
          action={
            hasFilters ? (
              <Button onClick={() => setFilters(EMPTY_FILTERS)} size="sm" variant="ghost">
                <FiX aria-hidden="true" size={14} /> {tr("visitHistory.clearFilters")}
              </Button>
            ) : null
          }
          description={offline ? tr("patientsStaff.youReOfflineShowing") : undefined}
          title={tr("patientsStaff.findPatients")}
        />
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1.3fr_1fr_1fr_1.2fr]">
            <Input icon={FiSearch} label={tr("patientsStaff.search")} maxLength={100} onChange={setFilter("search")} placeholder={tr("patientsStaff.namePhonePatientId")} value={filters.search} />
            <Input icon={FiMapPin} label={tr("patientsStaff.village")} maxLength={60} onChange={setFilter("village")} placeholder={tr("patientsStaff.anyVillage")} value={filters.village} />
            <Select label={tr("patientsStaff.gender")} onChange={setFilter("gender")} value={filters.gender}>
              <option value="">{tr("patientsStaff.any")}</option>
              <option value="female">{tr("patientsStaff.female")}</option>
              <option value="male">{tr("patientsStaff.male")}</option>
              <option value="other">{tr("patientsStaff.other")}</option>
            </Select>
            <Select label={tr("patientsStaff.ageGroup")} onChange={setFilter("ageGroup")} value={filters.ageGroup}>
              <option value="">{tr("patientsStaff.anyAge")}</option>
              <option value="child">{tr("patientsStaff.child017")}</option>
              <option value="adult">{tr("patientsStaff.adult1859")}</option>
              <option value="senior">{tr("patientsStaff.senior60")}</option>
            </Select>
            <Select label={tr("patientsStaff.medicines2")} onChange={setFilter("hasActiveMedicines")} value={filters.hasActiveMedicines}>
              <option value="">{tr("patientsStaff.anyone")}</option>
              <option value="true">{tr("patientsStaff.hasActiveMedicines")}</option>
              <option value="false">{tr("patientsStaff.noActiveMedicines")}</option>
            </Select>
          </div>

          <DataTable
            caption={tr("patientsStaff.patients")}
            columns={columns}
            emptyDescription={hasFilters ? tr("patientsStaff.tryFewerFiltersDifferent") : tr("patientsStaff.registerFirstPatientGet")}
            emptyTitle={tr("patientsStaff.noPatientsFound")}
            loading={loading}
            rows={rows}
          />
          {!offline ? <Pagination limit={PAGE_SIZE} onChange={setPage} page={page} total={data.total} /> : null}
        </CardContent>
      </Card>
      {showArchived ? <ArchivedPatientsDialog onClose={() => setShowArchived(false)} onRestored={loadPatients} /> : null}
      {canRegister ? <FloatingActionButton label={tr("patientsStaff.addPatient")} to="/patients/register" /> : null}
      <Dialog onClose={() => setQrPatient(null)} open={Boolean(qrPatient)} size="sm" title={qrPatient ? tr("patientsStaff.qrFor", { name: n(qrPatient.name) }) : ""}>
        {qrPatient ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <PatientQrCode label={tr("patientsStaff.qrFor", { name: n(qrPatient.name) })} size={220} value={qrPatient.qrCodeValue} />
            <p className="text-lg font-semibold text-fg">{n(qrPatient.name)}</p>
            <p className="text-sm text-fg-muted">{qrPatient.patientId}</p>
            <ClinicLine />
            <Button onClick={() => window.print()} size="sm" variant="secondary">
              {tr("patientsStaff.printQr")}
            </Button>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
