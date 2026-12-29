import { useCallback, useEffect, useState } from "react";
import { FiCheck, FiCopy, FiSmartphone } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { useConfirm } from "../ui/ConfirmDialog";
import { Dialog } from "../ui/Dialog";
import { Skeleton } from "../ui/Skeleton";
import { getErrorMessage, useToast } from "../ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { currentLocale, tr } from "../../i18n";

const MANAGER_ROLES = ["admin", "doctor", "receptionist"];

/**
 * Staff view of a patient's app login: create it, hand over a one-time
 * temporary password, reset it, or disable it.
 */
export function PatientAppAccessCard({ patientId, patientName }) {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [handover, setHandover] = useState(null); // { temporaryPassword, loginPhone, patientId }
  const [copied, setCopied] = useState(false);
  const canManage = MANAGER_ROLES.includes(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/patients/${patientId}/account`);
      setStatus(response.data.data);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [patientId, toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(action, { confirmOptions, successMessage } = {}) {
    if (confirmOptions && !(await confirm(confirmOptions))) return;
    setBusy(true);
    try {
      const response = await api.post(`/patients/${patientId}/account${action}`);
      const data = response.data.data;
      setStatus(data);
      if (data.temporaryPassword) {
        setHandover(data);
        setCopied(false);
      }
      if (successMessage) toast.success(successMessage);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(handover.temporaryPassword);
      setCopied(true);
    } catch {
      toast.info(tr("patientsStaff.copyIsnTAvailable"));
    }
  }

  return (
    <Card>
      <CardHeader
        description={tr("patientsStaff.letsPatientSeeTheir")}
        title={tr("patientsStaff.patientAppLogin")}
      />
      <CardContent>
        {loading ? <Skeleton className="h-16 w-full" /> : null}

        {!loading && status && !status.exists ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-fg-secondary">
              No app login yet. The patient will sign in with <strong className="text-fg">{status.loginPhone || "their mobile number"}</strong> or
              Patient ID <strong className="text-fg">{status.patientId}</strong>.
            </p>
            {canManage ? (
              <Button
                disabled={!status.loginPhone}
                loading={busy}
                onClick={() => run("", { successMessage: tr("patientsStaff.loginCreated") })}
                title={status.loginPhone ? undefined : tr("patientsStaff.addValidMobileNumber")}
              >
                <FiSmartphone aria-hidden="true" size={16} />
                {tr("patientsStaff.createAppLogin")}
              </Button>
            ) : null}
          </div>
        ) : null}

        {!loading && status?.exists ? (
          <div className="space-y-4">
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-fg-muted">{tr("patientsStaff.status")}</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                  <Badge tone={status.isActive ? "success" : "danger"}>{status.isActive ? tr("patientsStaff.active") : tr("patientsStaff.disabled")}</Badge>
                  {status.mustChangePassword ? <Badge tone="warning">{tr("patientsStaff.temporaryPassword")}</Badge> : null}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">{tr("patientsStaff.signs")}</dt>
                <dd className="mt-1 font-medium text-fg">
                  {status.loginPhone} · {status.patientId}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">{tr("patientsStaff.lastSign")}</dt>
                <dd className="mt-1 font-medium text-fg">
                  {status.lastLoginAt ? new Date(status.lastLoginAt).toLocaleString(currentLocale()) : tr("patientsStaff.never")}
                </dd>
              </div>
            </dl>

            {canManage ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={busy}
                  onClick={() =>
                    run("/reset-password", {
                      confirmOptions: {
                        get title() { return tr("patientsStaff.resetPatientSPassword"); },
                        message: tr("patientsStaff.resetMessage", { name: patientName }),
                        get confirmLabel() { return tr("patientsStaff.resetPassword"); },
                        tone: "primary",
                      },
                      successMessage: tr("patientsStaff.passwordCreated"),
                    })
                  }
                  size="sm"
                  variant="secondary"
                >
                  {tr("patientsStaff.resetPassword")}
                </Button>
                {status.isActive ? (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      run("/disable", {
                        confirmOptions: {
                          get title() { return tr("patientsStaff.disableAppLogin"); },
                          message: tr("patientsStaff.disableMessage", { name: patientName }),
                          get confirmLabel() { return tr("patientsStaff.disableLogin"); },
                        },
                        successMessage: tr("patientsStaff.loginDisabled"),
                      })
                    }
                    size="sm"
                    variant="ghost"
                  >
                    {tr("patientsStaff.disableLogin")}
                  </Button>
                ) : (
                  <Button disabled={busy} onClick={() => run("/enable", { successMessage: tr("patientsStaff.loginEnabled") })} size="sm" variant="secondary">
                    {tr("patientsStaff.enableLogin")}
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>

      {/* One-time temporary password hand-over */}
      <Dialog
        description={tr("patientsStaff.giveTheseDetailsPatient")}
        dismissible
        footer={<Button onClick={() => setHandover(null)}>{tr("patientsStaff.done")}</Button>}
        onClose={() => setHandover(null)}
        open={Boolean(handover)}
        size="sm"
        title={tr("patientsStaff.patientAppLoginDetails")}
      >
        {handover ? (
          <div className="space-y-3 text-sm">
            <div className="rounded-lg bg-surface-muted p-3">
              <p className="text-fg-muted">{tr("patientsStaff.signPhone")}</p>
              <p className="font-semibold text-fg">{handover.loginPhone}</p>
              <p className="mt-2 text-fg-muted">{tr("patientsStaff.patientId")}</p>
              <p className="font-semibold text-fg">{handover.patientId}</p>
            </div>
            <div className="rounded-lg border border-primary bg-primary-soft p-3">
              <p className="text-fg-muted">{tr("patientsStaff.temporaryPassword")}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="text-xl font-bold tracking-wider text-fg">{handover.temporaryPassword}</code>
                <Button aria-label={tr("patientsStaff.copyPassword")} onClick={copyPassword} size="sm" variant="secondary">
                  {copied ? <FiCheck aria-hidden="true" size={14} /> : <FiCopy aria-hidden="true" size={14} />}
                  {copied ? tr("patientsStaff.copied") : tr("patientsStaff.copy")}
                </Button>
              </div>
            </div>
            <p className="text-fg-muted">{tr("patientsStaff.patientWillAskedChoose")}</p>
          </div>
        ) : null}
      </Dialog>
    </Card>
  );
}
