import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiKey, FiPlus, FiSearch } from "react-icons/fi";
import { Toggle } from "../../components/settings/Toggle";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { ErrorState } from "../../components/ui/EmptyState";
import { Input, Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { Pagination } from "../../components/ui/Pagination";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { n } from "../../utils/names";

const STAFF_ROLES = ["admin", "doctor", "nurse", "receptionist", "pharmacist", "lab_technician", "health_worker"];

const NAME_FIELDS = ["firstName", "lastName", "firstNameTa", "lastNameTa", "gender", "designation"];

/** Admin: who works here, what they may open, and switching accounts on or off. */
export function StaffPage() {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [resetting, setResetting] = useState(null);
  const { data, loading, error, reload } = useApi("/users", { search, role, page, limit: 15 });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(text.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [text]);

  const done = () => {
    setEditing(null);
    setResetting(null);
    reload({ quiet: true });
  };

  const columns = [
    {
      key: "fullName",
      label: t("staff.name"),
      render: (value, row) => (
        <span>
          <span className="font-medium">{n(value)}</span>
          {row.designation ? <span className="block text-xs text-fg-secondary">{t(`designations.${row.designation}`, { defaultValue: row.designation })}</span> : null}
          <span className="block break-all text-xs text-fg-muted">{row.email}</span>
        </span>
      ),
    },
    { key: "role", label: t("staff.role"), render: (value) => t(`staff.roles.${value}`) },
    { key: "phone", label: t("staff.phone"), render: (value) => value || "—" },
    { key: "isActive", label: t("messageCenter.status"), render: (value) => <Badge tone={value ? "success" : "neutral"}>{value ? t("staff.active") : t("staff.inactive")}</Badge> },
    {
      key: "actions",
      label: t("messageCenter.actions"),
      render: (_value, row) => (
        <span className="flex flex-wrap justify-end gap-2 md:justify-start">
          <Button onClick={() => setEditing(row)} size="sm" variant="secondary">
            {t("messageCenter.edit")}
          </Button>
          <Button onClick={() => setResetting(row)} size="sm" variant="ghost">
            <FiKey aria-hidden="true" /> {t("staff.newPassword")}
          </Button>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <Button className="w-full sm:w-auto" onClick={() => setEditing({})} size="lg">
            <FiPlus aria-hidden="true" /> {t("staff.add")}
          </Button>
        }
        description={t("staff.description")}
        title={t("staff.title")}
      />
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <Input icon={FiSearch} label={t("common.search")} onChange={(event) => setText(event.target.value)} placeholder={t("staff.searchHint")} value={text} />
        <Select
          label={t("staff.role")}
          onChange={(event) => {
            setRole(event.target.value);
            setPage(1);
          }}
          value={role}
        >
          <option value="">{t("messageCenter.all")}</option>
          {STAFF_ROLES.map((value) => (
            <option key={value} value={value}>
              {t(`staff.roles.${value}`)}
            </option>
          ))}
        </Select>
      </div>
      {error ? (
        <ErrorState description={error} onRetry={reload} />
      ) : (
        <DataTable caption={t("staff.title")} columns={columns} emptyDescription={t("staff.emptyHint")} emptyTitle={t("staff.empty")} loading={loading && !data} rows={(data?.items || []).filter((row) => row.role !== "patient")} />
      )}
      {data ? <Pagination limit={15} onChange={setPage} page={page} total={data.pagination.total} /> : null}
      {editing ? <StaffDialog onClose={() => setEditing(null)} onSaved={done} person={editing} /> : null}
      {resetting ? <PasswordDialog onClose={() => setResetting(null)} onSaved={done} person={resetting} /> : null}
    </div>
  );
}

function StaffDialog({ person, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const isNew = !person._id;
  const [form, setForm] = useState({ ...Object.fromEntries(NAME_FIELDS.map((field) => [field, person[field] || ""])), email: person.email || "", phone: person.phone || "", role: person.role || "receptionist", isActive: person.isActive ?? true, password: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { password, isActive, ...details } = form;
      await (isNew ? api.post("/users", { ...details, password }) : api.patch(`/users/${person._id}`, { ...details, isActive }));
      toast.success(isNew ? t("staff.added") : t("messageCenter.saved"));
      onSaved();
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
          <Button onClick={onClose} variant="secondary">
            {t("common.cancel")}
          </Button>
          <Button form="staff-form" loading={saving} type="submit">
            {t("common.save")}
          </Button>
        </>
      }
      onClose={onClose}
      open
      title={isNew ? t("staff.add") : n(person.fullName)}
    >
      <form className="space-y-4" id="staff-form" noValidate onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input autoComplete="off" error={errors.firstName} label={t("staff.name")} onChange={set("firstName")} required value={form.firstName} />
          <Input autoComplete="off" error={errors.lastName} hint={t("personName.initialHint")} label={t("personName.initial")} onChange={set("lastName")} required value={form.lastName} />
          <Input autoComplete="off" error={errors.firstNameTa} label={t("personName.firstNameTa")} lang="ta" onChange={set("firstNameTa")} value={form.firstNameTa} />
          <Input autoComplete="off" error={errors.lastNameTa} label={t("personName.lastNameTa")} lang="ta" onChange={set("lastNameTa")} value={form.lastNameTa} />
          <Select label={t("personName.gender")} onChange={set("gender")} value={form.gender}>
            <option value="">—</option>
            {["female", "male", "other"].map((value) => (
              <option key={value} value={value}>
                {t(`modulesPage.${value}`)}
              </option>
            ))}
          </Select>
          <Input autoComplete="off" error={errors.designation} label={t("personName.designation")} onChange={set("designation")} value={form.designation} />
        </div>
        <Input autoComplete="off" error={errors.email} hint={t("staff.emailHint")} label={t("staff.email")} onChange={set("email")} required type="email" value={form.email} />
        <Input autoComplete="off" error={errors.phone} inputMode="tel" label={t("staff.phone")} onChange={set("phone")} type="tel" value={form.phone} />
        <Select error={errors.role} label={t("staff.role")} onChange={set("role")} value={form.role}>
          {STAFF_ROLES.map((value) => (
            <option key={value} value={value}>
              {t(`staff.roles.${value}`)}
            </option>
          ))}
        </Select>
        {isNew ? (
          <PasswordInput autoComplete="new-password" error={errors.password} hint={t("staff.passwordHint")} label={t("staff.firstPassword")} onChange={set("password")} required value={form.password} />
        ) : (
          <Toggle checked={form.isActive} hint={t("staff.activeHint")} id="staff-active" label={t("staff.active")} onChange={(isActive) => setForm({ ...form, isActive })} />
        )}
      </form>
    </Dialog>
  );
}

function PasswordDialog({ person, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.post(`/users/${person._id}/reset-password`, { password });
      toast.success(t("staff.passwordSet"));
      onSaved();
    } catch (failure) {
      setError(serverFieldErrors(failure).password || getErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      description={t("staff.newPasswordHint", { name: n(person.fullName) })}
      footer={
        <>
          <Button onClick={onClose} variant="secondary">
            {t("common.cancel")}
          </Button>
          <Button form="staff-password-form" loading={saving} type="submit">
            {t("common.save")}
          </Button>
        </>
      }
      onClose={onClose}
      open
      size="sm"
      title={t("staff.newPassword")}
    >
      <form id="staff-password-form" onSubmit={submit}>
        <PasswordInput autoComplete="new-password" error={error} hint={t("staff.passwordHint")} label={t("staff.newPassword")} onChange={(event) => setPassword(event.target.value)} required value={password} />
      </form>
    </Dialog>
  );
}
