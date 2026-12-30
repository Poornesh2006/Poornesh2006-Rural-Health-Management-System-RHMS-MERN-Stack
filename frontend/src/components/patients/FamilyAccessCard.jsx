import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FiUsers } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { useConfirm } from "../ui/ConfirmDialog";
import { ErrorState } from "../ui/EmptyState";
import { LoadingBlock } from "../ui/Spinner";
import { getErrorMessage, useToast } from "../ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { n } from "../../utils/names";

/** Same list as the server's PATIENT_ACCOUNT_MANAGERS. */
const CAN_DECIDE = ["admin", "doctor", "receptionist"];

/**
 * Staff view of family access for one patient: who looks after them in the
 * patient app, and whom they look after. Pending requests to link an existing
 * patient can be approved here after checking with the patient in person.
 */
export function FamilyAccessCard({ patientId, patientName }) {
  const { t } = useTranslation();
  const relationOf = (code) => t(`family.relations.${code || "other"}`, { defaultValue: t("family.relations.other") }).toLowerCase();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [links, setLinks] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const canDecide = CAN_DECIDE.includes(user?.role);

  const load = useCallback(async () => {
    try {
      const response = await api.get(`/patients/${patientId}/family`);
      setLinks(response.data.data);
      setError("");
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(link, action) {
    const manager = n(link.manager?.fullName) || t("familyStaff.someone");
    const member = n(link.member?.fullName) || t("familyStaff.thisPatient");
    const ok = await confirm(
      action === "approve"
        ? {
            title: t("familyStaff.allowTitle"),
            message: t("familyStaff.allowMessage", { manager, member }),
            confirmLabel: t("familyStaff.allowConfirm"),
            cancelLabel: t("common.cancel"),
            tone: "primary",
          }
        : {
            title: t("familyStaff.removeTitle"),
            message: t("familyStaff.removeMessage", { manager, member }),
            confirmLabel: t("familyStaff.removeConfirm"),
            cancelLabel: t("family.keep"),
            tone: "danger",
          },
    );
    if (!ok) return;
    setBusy(link.linkId);
    try {
      await api.post(`/patients/${patientId}/family/${link.linkId}/${action}`);
      toast.success(action === "approve" ? t("familyStaff.allowed") : t("familyStaff.removed"));
      await load();
    } catch (decideError) {
      toast.error(getErrorMessage(decideError));
    } finally {
      setBusy("");
    }
  }

  return (
    <Card>
      <CardHeader
        description={t("familyStaff.description", { name: patientName })}
        title={t("familyStaff.title")}
      />
      <CardContent>
        {error ? (
          <ErrorState description={error} onRetry={load} title={t("familyStaff.loadError")} />
        ) : !links ? (
          <LoadingBlock label={t("familyStaff.loading")} />
        ) : !links.length ? (
          <p className="flex items-center gap-2 text-sm text-fg-muted">
            <FiUsers aria-hidden="true" size={16} /> {t("familyStaff.none")}
          </p>
        ) : (
          <ul className="space-y-3">
            {links.map((link) => {
              const other = link.direction === "managedBy" ? link.manager : link.member;
              return (
                <li className="flex flex-col gap-3 rounded-xl border border-line p-3 sm:flex-row sm:items-center sm:justify-between" key={link.linkId}>
                  <div className="text-sm">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-fg">
                      {other ? (
                        <Link className="text-primary hover:underline" to={`/patients/${other.patientId}`}>
                          {n(other.fullName)}
                        </Link>
                      ) : (
                        t("familyStaff.unknown")
                      )}
                      <Badge tone={link.status === "active" ? "success" : "warning"}>{link.status === "active" ? t("familyStaff.active") : t("familyStaff.waiting")}</Badge>
                      {link.member?.registeredBy === "family" && link.direction === "manages" ? <Badge tone="info">{t("familyStaff.addedInApp")}</Badge> : null}
                    </p>
                    <p className="text-fg-muted">
                      {link.direction === "managedBy"
                        ? t("familyStaff.looksAfter", { name: patientName, relation: relationOf(link.relation) })
                        : t("familyStaff.lookedAfterBy", { name: patientName, relation: relationOf(link.relation) })}
                    </p>
                  </div>
                  {canDecide ? (
                    <div className="flex gap-2">
                      {link.status === "pending" && link.direction === "managedBy" ? (
                        <Button disabled={busy === link.linkId} onClick={() => decide(link, "approve")} size="sm" variant="success">
                          {t("familyStaff.approve")}
                        </Button>
                      ) : null}
                      <Button disabled={busy === link.linkId} onClick={() => decide(link, "remove")} size="sm" variant="ghost">
                        {t("family.remove")}
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
