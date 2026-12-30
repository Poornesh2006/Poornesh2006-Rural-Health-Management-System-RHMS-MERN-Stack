import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { FiEdit2, FiEye, FiLock, FiPlus, FiTrash2, FiUserPlus } from "react-icons/fi";
import { Toggle } from "../../components/settings/Toggle";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { LoadingBlock } from "../../components/ui/Spinner";
import { Tabs } from "../../components/ui/Tabs";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useFamily } from "../../context/FamilyContext";
import { api } from "../../services/api";
import { serverFieldErrors, todayIso } from "../../utils/care-plan";
import { initialsOf, n } from "../../utils/names";

const RELATIONS = ["mother", "father", "spouse", "son", "daughter", "grandmother", "grandfather", "sibling", "other"];
const NEW_PERSON = { firstName: "", lastName: "", gender: "", dateOfBirth: "", relation: "", nickname: "", phone: "", conditions: "", allergies: "" };
const EXISTING = { patientId: "", phone: "", relation: "", nickname: "" };
const splitList = (text) => text.split(",").map((item) => item.trim()).filter(Boolean);

function RelationSelect({ value, onChange, error }) {
  const { t } = useTranslation();
  return (
    <Select error={error} label={t("family.relation")} onChange={(event) => onChange(event.target.value)} required value={value}>
      <option value="">{t("family.chooseRelation")}</option>
      {RELATIONS.map((relation) => (
        <option key={relation} value={relation}>
          {t(`family.relations.${relation}`)}
        </option>
      ))}
    </Select>
  );
}

/** "Add family member": a new person, or someone already registered at the clinic. */
function AddMemberDialog({ open, onClose, onAdded }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [mode, setMode] = useState("new");
  const [person, setPerson] = useState(NEW_PERSON);
  const [existing, setExisting] = useState(EXISTING);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setMode("new");
      setPerson(NEW_PERSON);
      setExisting(EXISTING);
      setErrors({});
    }
  }, [open]);

  const setField = (setter, key) => (value) => {
    setter((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const onText = (setter, key) => (event) => setField(setter, key)(event.target.value);

  function validate() {
    const found = {};
    if (mode === "new") {
      if (!person.firstName.trim()) found.firstName = t("family.errors.firstName");
      if (!person.lastName.trim()) found.lastName = t("family.errors.lastName");
      if (!person.gender) found.gender = t("family.errors.gender");
      if (!person.dateOfBirth) found.dateOfBirth = t("family.errors.dateOfBirth");
      else if (person.dateOfBirth > todayIso()) found.dateOfBirth = t("family.errors.futureDate");
      if (person.phone && person.phone.replace(/\D/g, "").length !== 10) found.phone = t("family.errors.phone");
      if (!person.relation) found.relation = t("family.errors.relation");
    } else {
      if (existing.patientId.trim().length < 5) found.patientId = t("family.errors.patientId");
      if (existing.phone.replace(/\D/g, "").length !== 10) found.phone = t("family.errors.phone");
      if (!existing.relation) found.relation = t("family.errors.relation");
    }
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      if (mode === "new") {
        const { conditions, allergies, ...rest } = person;
        const response = await api.post("/family/members", { ...rest, chronicDiseases: splitList(conditions), allergies: splitList(allergies) });
        toast.success(t("family.added", { name: n(response.data.data.displayName) }));
      } else {
        const response = await api.post("/family/links", existing);
        toast.success(response.data.data.needsApprovalFrom === "member" ? t("family.requestSentMember") : t("family.requestSentClinic"));
      }
      onAdded();
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      description={t("family.addDescription")}
      footer={
        <>
          <Button disabled={saving} onClick={onClose} variant="secondary">
            {t("family.close")}
          </Button>
          <Button form="add-family-form" loading={saving} type="submit">
            <FiUserPlus aria-hidden="true" size={16} /> {mode === "new" ? t("family.addButton") : t("family.sendRequest")}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      size="lg"
      title={t("family.addTitle")}
    >
      <Tabs
        ariaLabel={t("family.addTitle")}
        items={[
          { value: "new", label: t("family.newPerson") },
          { value: "existing", label: t("family.existingPatient") },
        ]}
        onChange={(value) => {
          setMode(value);
          setErrors({});
        }}
        value={mode}
      />
      <form className="mt-4 space-y-4" id="add-family-form" noValidate onSubmit={handleSubmit}>
        {mode === "new" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input autoFocus error={errors.firstName} label={t("family.firstName")} maxLength={60} onChange={onText(setPerson, "firstName")} required value={person.firstName} />
              <Input error={errors.lastName} label={t("family.lastName")} maxLength={60} onChange={onText(setPerson, "lastName")} required value={person.lastName} />
              <Select error={errors.gender} label={t("family.gender")} onChange={onText(setPerson, "gender")} required value={person.gender}>
                <option value="">{t("family.chooseGender")}</option>
                <option value="female">{t("family.genders.female")}</option>
                <option value="male">{t("family.genders.male")}</option>
                <option value="other">{t("family.genders.other")}</option>
              </Select>
              <Input error={errors.dateOfBirth} label={t("family.dateOfBirth")} max={todayIso()} min="1900-01-01" onChange={onText(setPerson, "dateOfBirth")} required type="date" value={person.dateOfBirth} />
              <RelationSelect error={errors.relation} onChange={setField(setPerson, "relation")} value={person.relation} />
              <Input error={errors.nickname} hint={t("family.nicknameHint")} label={t("family.nickname")} maxLength={30} onChange={onText(setPerson, "nickname")} value={person.nickname} />
              <Input error={errors.phone} hint={t("family.phoneHint")} inputMode="numeric" label={t("family.phoneOptional")} maxLength={14} onChange={onText(setPerson, "phone")} type="tel" value={person.phone} />
            </div>
            <Textarea hint={t("family.listHint")} label={t("family.conditions")} maxLength={300} onChange={onText(setPerson, "conditions")} rows={2} value={person.conditions} />
            <Textarea hint={t("family.listHint")} label={t("family.allergies")} maxLength={300} onChange={onText(setPerson, "allergies")} rows={2} value={person.allergies} />
            <p className="text-xs text-fg-muted">{t("family.newPersonNote")}</p>
          </>
        ) : (
          <>
            <p className="text-sm text-fg-secondary">{t("family.existingIntro")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input autoFocus error={errors.patientId} hint={t("family.patientIdHint")} label={t("family.patientId")} maxLength={40} onChange={onText(setExisting, "patientId")} required value={existing.patientId} />
              <Input error={errors.phone} inputMode="numeric" label={t("family.phoneOnRecord")} maxLength={14} onChange={onText(setExisting, "phone")} required type="tel" value={existing.phone} />
              <RelationSelect error={errors.relation} onChange={setField(setExisting, "relation")} value={existing.relation} />
              <Input error={errors.nickname} hint={t("family.nicknameHint")} label={t("family.nickname")} maxLength={30} onChange={onText(setExisting, "nickname")} value={existing.nickname} />
            </div>
            <p className="flex items-start gap-2 rounded-lg bg-surface-muted px-3 py-2 text-xs text-fg-secondary">
              <FiLock aria-hidden="true" className="mt-0.5 shrink-0" size={14} /> {t("family.existingPrivacy")}
            </p>
          </>
        )}
      </form>
    </Dialog>
  );
}

/** Short name, relation and "send me their reminders". */
function EditMemberDialog({ member, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState({ nickname: "", relation: "other", notifyManager: true });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (member) setForm({ nickname: member.nickname || "", relation: member.relation, notifyManager: member.notifyManager });
  }, [member]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/family/links/${member.linkId}`, form);
      toast.success(t("family.saved"));
      onSaved();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      footer={
        <>
          <Button disabled={saving} onClick={onClose} variant="secondary">
            {t("family.close")}
          </Button>
          <Button form="edit-family-form" loading={saving} type="submit">
            {t("family.save")}
          </Button>
        </>
      }
      onClose={onClose}
      open={Boolean(member)}
      title={t("family.editTitle", { name: member?.displayName || "" })}
    >
      <form className="space-y-4" id="edit-family-form" onSubmit={save}>
        <Input hint={t("family.nicknameHint")} label={t("family.nickname")} maxLength={30} onChange={(event) => setForm((current) => ({ ...current, nickname: event.target.value }))} value={form.nickname} />
        <RelationSelect onChange={(relation) => setForm((current) => ({ ...current, relation }))} value={form.relation} />
        <Toggle
          checked={form.notifyManager}
          hint={t("family.notifyHint")}
          id="family-notify"
          label={t("family.notifyLabel")}
          onChange={(notifyManager) => setForm((current) => ({ ...current, notifyManager }))}
        />
      </form>
    </Dialog>
  );
}

/**
 * Family screen (patient app): the people you look after, adding someone,
 * and who can see YOUR record (with allow / decline / remove).
 */
export function FamilyPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { family, refresh, switchTo, viewingMember } = useFamily();
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  async function run(linkId, request, successMessage) {
    setBusy(linkId);
    try {
      await request();
      toast.success(successMessage);
      await refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  async function removeMember(member) {
    const ok = await confirm({
      title: member.status === "pending" ? t("family.cancelRequestTitle") : t("family.removeTitle", { name: n(member.displayName) }),
      message: member.status === "pending" ? t("family.cancelRequestMessage") : t("family.removeMessage", { name: n(member.displayName) }),
      confirmLabel: member.status === "pending" ? t("family.cancelRequest") : t("family.remove"),
      cancelLabel: t("family.keep"),
      tone: "danger",
    });
    if (!ok) return;
    if (viewingMember?.linkId === member.linkId) switchTo("");
    run(member.linkId, () => api.delete(`/family/links/${member.linkId}`), t("family.removed"));
  }

  async function answer(link, decision) {
    if (decision === "decline") {
      const ok = await confirm({
        title: t("family.declineTitle"),
        message: t("family.declineMessage", { name: link.managerName }),
        confirmLabel: t("family.decline"),
        cancelLabel: t("family.close"),
        tone: "danger",
      });
      if (!ok) return;
    }
    run(link.linkId, () => api.post(`/family/links/${link.linkId}/respond`, { decision }), decision === "allow" ? t("family.allowed") : t("family.declined"));
  }

  async function revoke(link) {
    const ok = await confirm({
      title: t("family.revokeTitle"),
      message: t("family.revokeMessage", { name: link.managerName }),
      confirmLabel: t("family.revoke"),
      cancelLabel: t("family.keep"),
      tone: "danger",
    });
    if (!ok) return;
    run(link.linkId, () => api.delete(`/family/links/${link.linkId}`), t("family.revoked"));
  }

  if (loading) {
    return (
      <>
        <PageHeader title={t("family.title")} />
        <LoadingBlock label={t("common.loading")} />
      </>
    );
  }

  const openCount = family.members.length;
  const atLimit = openCount >= family.maxMembers;

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <Button disabled={atLimit} onClick={() => setAddOpen(true)}>
            <FiPlus aria-hidden="true" size={16} /> {t("family.addTitle")}
          </Button>
        }
        description={t("family.description")}
        title={t("family.title")}
      />

      <Card>
        <CardHeader description={atLimit ? t("family.limit", { max: family.maxMembers }) : undefined} title={t("family.myFamily")} />
        <CardContent>
          {family.members.length ? (
            <ul className="space-y-3">
              {family.members.map((member) => (
                <li className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between" key={member.linkId}>
                  <div className="flex items-start gap-3">
                    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-bold text-primary">
                      {initialsOf(member.displayName)}
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                        {n(member.displayName)}
                        {member.status === "pending" ? <Badge tone="warning">{t("family.pending")}</Badge> : null}
                        {member.notifyManager && member.status === "active" ? <Badge tone="brand">{t("family.getsReminders")}</Badge> : null}
                      </p>
                      <p className="text-sm text-fg-secondary">
                        {[n(member.patient?.fullName), t(`family.relations.${member.relation}`), member.patient?.age != null ? t("family.age", { age: member.patient.age }) : ""]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {member.status === "pending" ? (
                        <p className="mt-1 text-xs text-fg-muted">{member.hasOwnLogin ? t("family.pendingMember") : t("family.pendingClinic")}</p>
                      ) : member.patient?.registeredBy === "family" ? (
                        <p className="mt-1 text-xs text-fg-muted">{t("family.confirmAtClinic")}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {member.status === "active" ? (
                      <>
                        <Button
                          onClick={() => {
                            switchTo(member.patient.patientId);
                            navigate("/");
                          }}
                          size="sm"
                        >
                          <FiEye aria-hidden="true" size={14} /> {t("family.view")}
                        </Button>
                        <Button aria-label={t("family.editTitle", { name: n(member.displayName) })} onClick={() => setEditing(member)} size="sm" variant="outline">
                          <FiEdit2 aria-hidden="true" size={14} /> {t("family.edit")}
                        </Button>
                      </>
                    ) : null}
                    <Button disabled={busy === member.linkId} onClick={() => removeMember(member)} size="sm" variant="ghost">
                      <FiTrash2 aria-hidden="true" size={14} /> {member.status === "pending" ? t("family.cancelRequest") : t("family.remove")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              action={
                <Button onClick={() => setAddOpen(true)} size="sm">
                  <FiPlus aria-hidden="true" size={14} /> {t("family.addTitle")}
                </Button>
              }
              compact
              description={t("family.emptyHint")}
              title={t("family.empty")}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader description={t("family.whoCanSeeHint")} title={t("family.whoCanSee")} />
        <CardContent>
          {family.managedBy.length ? (
            <ul className="space-y-3">
              {family.managedBy.map((link) => (
                <li className="flex flex-col gap-3 rounded-xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between" key={link.linkId}>
                  <div>
                    <p className="font-medium text-fg">{link.managerName}</p>
                    <p className="text-sm text-fg-muted">{link.status === "pending" ? t("family.asksAccess") : t("family.hasAccess")}</p>
                  </div>
                  <div className="flex gap-2">
                    {link.status === "pending" ? (
                      <>
                        <Button disabled={busy === link.linkId} onClick={() => answer(link, "allow")} size="sm" variant="success">
                          {t("family.allow")}
                        </Button>
                        <Button disabled={busy === link.linkId} onClick={() => answer(link, "decline")} size="sm" variant="outline">
                          {t("family.decline")}
                        </Button>
                      </>
                    ) : (
                      <Button disabled={busy === link.linkId} onClick={() => revoke(link)} size="sm" variant="ghost">
                        {t("family.revoke")}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-muted">{t("family.nobodyCanSee")}</p>
          )}
        </CardContent>
      </Card>

      <p className="flex items-start gap-2 text-xs text-fg-muted">
        <FiLock aria-hidden="true" className="mt-0.5 shrink-0" size={14} /> {t("family.privacyNote")}
      </p>

      <AddMemberDialog onAdded={refresh} onClose={() => setAddOpen(false)} open={addOpen} />
      <EditMemberDialog member={editing} onClose={() => setEditing(null)} onSaved={refresh} />
    </div>
  );
}
