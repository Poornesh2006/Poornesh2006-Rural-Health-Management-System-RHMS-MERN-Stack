import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiSearch, FiX } from "react-icons/fi";
import { api } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Input, Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { Pagination } from "../../components/ui/Pagination";
import { getErrorMessage } from "../../components/ui/Toast";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { codeLabel, currentLocale, tr } from "../../i18n";
import { n } from "../../utils/names";

const PAGE_SIZE = 20;
const EMPTY_FILTERS = { search: "", doctorId: "", from: "", to: "" };

const formatDay = (value) => (value ? new Date(value).toLocaleDateString(currentLocale(), { day: "numeric", month: "short", year: "numeric" }) : "");

/**
 * Every clinic visit, newest first. Search by patient, visit ID, complaint or
 * diagnosis; filter by doctor and dates. Each row links to the patient.
 */
export function VisitHistoryPage() {
  useTranslation(); // draws again when Tamil names arrive
  const location = useLocation();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [doctors, setDoctors] = useState([]);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/doctor-schedules/doctors").then((response) => setDoctors(response.data.data)).catch(() => {});
  }, []);

  // Wait for typing to pause before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search.trim()), 350);
    return () => clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => setPage(1), [search, filters.doctorId, filters.from, filters.to]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/visits", {
        params: { page, limit: PAGE_SIZE, search: search || undefined, doctorId: filters.doctorId || undefined, from: filters.from || undefined, to: filters.to || undefined },
      });
      const { items, pagination } = response.data.data;
      setData({ items, total: pagination.total });
      setError("");
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      setData({ items: [], total: 0 });
    } finally {
      setLoading(false);
    }
  }, [page, search, filters.doctorId, filters.from, filters.to]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  const hasFilters = Object.values(filters).some(Boolean);

  const columns = useMemo(
    () => [
      { key: "visitDate", label: tr("visitHistory.date"), render: (value, row) => <span>{formatDay(value)}<span className="block text-xs text-fg-muted">{row.visitId}</span></span> },
      {
        key: "patientName",
        label: tr("visitHistory.patient"),
        render: (value, row) => (
          <Link className="font-medium text-primary hover:underline" to={`/patients/${row.patientId}`}>
            {n(value) || row.patientId}
            <span className="block text-xs font-normal text-fg-muted">
              {[row.patientId, row.village].filter(Boolean).join(" · ")}
            </span>
          </Link>
        ),
      },
      {
        key: "diagnosis",
        label: tr("visitHistory.diagnosis"),
        render: (value, row) => (
          <span>
            {value || tr("visitHistory.noDiagnosis")}
            {row.complaint ? <span className="block text-xs text-fg-muted">{row.complaint}</span> : null}
          </span>
        ),
      },
      { key: "doctorName", label: tr("visitHistory.doctor") },
      { key: "bloodPressure", label: tr("visitHistory.bp"), render: (value) => value || "—" },
      { key: "medicineCount", label: tr("visitHistory.medicines"), render: (value) => (value ? tr("visitHistory.medicineCount", { count: value }) : "—") },
      {
        key: "followUpDate",
        label: tr("visitHistory.followUp"),
        render: (value, row) => (value ? formatDay(value) : <Badge tone={row.status === "completed" ? "success" : "info"}>{codeLabel(row.status)}</Badge>),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader breadcrumbs={getBreadcrumbs(location.pathname)} description={tr("visitHistory.description")} title={tr("visitHistory.title")} />

      <Card>
        <CardHeader
          action={
            hasFilters ? (
              <Button onClick={() => setFilters(EMPTY_FILTERS)} size="sm" variant="ghost">
                <FiX aria-hidden="true" size={14} /> {tr("visitHistory.clearFilters")}
              </Button>
            ) : null
          }
          description={error || tr("visitHistory.count", { count: data.total })}
          title={tr("visitHistory.findVisits")}
        />
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1.4fr_1fr_1fr]">
            <Input icon={FiSearch} label={tr("visitHistory.search")} maxLength={80} onChange={setFilter("search")} placeholder={tr("visitHistory.searchHint")} value={filters.search} />
            <Select label={tr("visitHistory.doctor")} onChange={setFilter("doctorId")} value={filters.doctorId}>
              <option value="">{tr("visitHistory.anyDoctor")}</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {n(doctor.name)}
                </option>
              ))}
            </Select>
            <Input label={tr("visitHistory.from")} max={filters.to || undefined} onChange={setFilter("from")} type="date" value={filters.from} />
            <Input label={tr("visitHistory.to")} min={filters.from || undefined} onChange={setFilter("to")} type="date" value={filters.to} />
          </div>

          <DataTable
            caption={tr("visitHistory.title")}
            columns={columns}
            emptyDescription={hasFilters ? tr("visitHistory.emptyFiltered") : tr("visitHistory.emptyHint")}
            emptyTitle={tr("visitHistory.empty")}
            loading={loading}
            rows={data.items}
          />
          <Pagination limit={PAGE_SIZE} onChange={setPage} page={page} total={data.total} />
        </CardContent>
      </Card>
    </div>
  );
}
