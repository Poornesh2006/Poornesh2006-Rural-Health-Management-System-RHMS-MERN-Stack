import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, saving } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useConnectivity } from "../../context/ConnectivityContext";
import { useTheme } from "../../context/ThemeContext";
import { useLanguage } from "../../hooks/useLanguage";
import { useDisplaySettings } from "../../hooks/useDisplaySettings";
import { AppReleasesCard } from "../../components/settings/AppReleasesCard";
import { ClinicDetailsCard } from "../../components/settings/ClinicDetailsCard";
import { DoctorProfileCard } from "../../components/settings/DoctorProfileCard";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { PageHeader } from "../../components/ui/PageHeader";
import { formatFileSize } from "../../utils/app-releases";
import { formatDateTime } from "../../utils/care-plan";
import { downloadFile } from "../../utils/download";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale } from "../../i18n";

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { setLanguage } = useLanguage();
  const { user } = useAuth();
  const { clearOfflineData, pendingCount, syncPendingMutations, lastSyncAt } = useConnectivity();
  const { themeMode, setThemeMode, reduceMotion, setReduceMotion } = useTheme();
  const [preferences, setPreferences] = useState(null);
  const [systemSettings, setSystemSettings] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [backups, setBackups] = useState([]);
  const [backupBusy, setBackupBusy] = useState("");
  const toast = useToast();
  const display = useDisplaySettings();
  const welcomeEnabled = display.settings?.showWelcome ?? true;

  async function loadData() {
    const [preferenceResponse, settingsResponse, sessionsResponse, backupsResponse] = await Promise.all([
      api.get("/notifications/preferences/me"),
      api.get("/system/settings"),
      api.get("/auth/sessions"),
      user?.role === "admin" ? api.get("/system/backups") : Promise.resolve({ data: { data: [] } }),
    ]);

    setPreferences(preferenceResponse.data.data);
    setSystemSettings(settingsResponse.data.data);
    setSessions(sessionsResponse.data.data);
    setBackups(backupsResponse.data.data || []);
  }

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  /** One backup job at a time; a problem is shown as a message. */
  async function runBackup(name, work) {
    setBackupBusy(name);
    try {
      await work();
      await loadData();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBackupBusy("");
    }
  }

  if (!preferences || !systemSettings) {
    return <p className="text-sm text-[var(--color-foreground-muted)]">{t("common.loading")}</p>;
  }

  const locale = currentLocale();

  // Switches the app and saves the language to the account.
  const applyLanguage = (nextLanguage) => setLanguage(nextLanguage);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs("/settings", t)}
        description={t("settings.description")}
        eyebrow={t("common.settings")}
        title={t("common.settings")}
      />

      {user?.role === "doctor" ? <DoctorProfileCard /> : null}
      {user?.role === "admin" ? <ClinicDetailsCard /> : null}
      {user?.role === "admin" ? <AppReleasesCard /> : null}

      <section className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader eyebrow={t("common.appearance")} title={t("common.welcomeExperience")} />
          <CardContent className="space-y-5">
            <div className="rounded-2xl border border-[var(--color-border)] p-4">
              <p className="text-sm font-semibold text-[var(--color-foreground)]">{t("common.theme")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {["light", "dark", "system"].map((mode) => (
                  <Button key={mode} onClick={() => setThemeMode(mode)} size="sm" type="button" variant={themeMode === mode ? "primary" : "secondary"}>
                    {t(`common.${mode}`)}
                  </Button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] p-4">
              <p className="text-sm font-semibold text-[var(--color-foreground)]">{t("common.language")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => applyLanguage("en")} size="sm" type="button" variant={i18n.language === "en" ? "primary" : "secondary"}>{t("common.english")}</Button>
                <Button onClick={() => applyLanguage("ta")} size="sm" type="button" variant={i18n.language === "ta" ? "primary" : "secondary"}>{t("common.tamil")}</Button>
              </div>
            </div>

            <label className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] p-4">
              <span>{t("common.reduceMotion")}</span>
              <input checked={reduceMotion} onChange={(event) => setReduceMotion(event.target.checked)} type="checkbox" />
            </label>

            <label className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] p-4">
              <span>{t("common.showWelcome")}</span>
              <input
                checked={welcomeEnabled}
                onChange={(event) => display.save({ showWelcome: event.target.checked })}
                type="checkbox"
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <Button onClick={() => window.dispatchEvent(new Event("rhms-replay-welcome"))} size="md" type="button" variant="secondary">
                {t("common.replayWelcome")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={t("common.preferences")} title={t("settings.notificationPreferences")} />
          <CardContent className="space-y-4">
            <label className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] p-4">
              <span>{t("settings.emailEnabled")}</span>
              <input checked={preferences.emailEnabled} onChange={(event) => setPreferences((current) => ({ ...current, emailEnabled: event.target.checked }))} type="checkbox" />
            </label>
            <label className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] p-4">
              <span>{t("settings.smsEnabled")}</span>
              <input checked={preferences.smsEnabled} onChange={(event) => setPreferences((current) => ({ ...current, smsEnabled: event.target.checked }))} type="checkbox" />
            </label>
            <label className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] p-4">
              <span>{t("settings.pushEnabled")}</span>
              <input checked={preferences.pushEnabled} onChange={(event) => setPreferences((current) => ({ ...current, pushEnabled: event.target.checked }))} type="checkbox" />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button onClick={async () => { await saving.put("/notifications/preferences/me", preferences); await loadData(); }} size="md" type="button">
                {t("common.save")}
              </Button>
              <Button onClick={() => applyLanguage(preferences.preferredLanguage)} size="md" type="button" variant="secondary">
                {t("common.applyLanguage")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={t("common.offline")} title={t("settings.offlineAndSync")} />
          <CardContent className="space-y-4">
            <p className="text-sm text-[var(--color-foreground-muted)]">{t("common.pendingOfflineItems")}: {new Intl.NumberFormat(locale).format(pendingCount)}</p>
            <p className="text-sm text-[var(--color-foreground-muted)]">{t("common.lastSync")}: {lastSyncAt || t("common.notYetSynchronized")}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={syncPendingMutations} size="md" type="button">{t("common.retry")}</Button>
              <Button onClick={clearOfflineData} size="md" type="button" variant="danger">{t("common.clearOfflineData")}</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={t("common.security")} title={t("settings.activeSessions")} />
          <CardContent className="space-y-3">
            {sessions.map((session) => (
              <div key={session.sessionId} className="rounded-2xl border border-[var(--color-border)] p-4">
                <p className="font-semibold text-[var(--color-foreground)]">{session.deviceName || t("common.unknownDevice")}</p>
                <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{session.userAgent}</p>
                <p className="mt-1 text-xs text-[var(--color-foreground-muted)]">{t("common.lastSync")}: {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(session.lastActiveAt))}</p>
                <div className="mt-3 flex gap-2">
                  {!session.revokedAt ? (
                    <Button onClick={async () => { await saving.delete(`/auth/sessions/${session.sessionId}`); await loadData(); }} size="sm" type="button" variant="secondary">
                      {t("common.revoke")}
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
            <Button onClick={async () => { await saving.post("/auth/sessions/revoke-others"); await loadData(); }} size="md" type="button" variant="ghost">
              {t("common.revokeOtherSessions")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={t("common.admin")} title={t("settings.backupCenter")} />
          <CardContent className="space-y-3">
            <p className="text-sm text-[var(--color-foreground-muted)]">{t("common.defaultLanguage")}: {systemSettings.languageDefaults?.defaultLanguage}</p>
            {user?.role === "admin" ? (
              <div className="space-y-3">
                <p className="text-sm text-[var(--color-foreground-muted)]">{t("settings.backupHelp")}</p>
                <Button disabled={Boolean(backupBusy)} onClick={() => runBackup("create", () => saving.post("/system/backups"))} size="md" type="button">
                  {backupBusy === "create" ? t("settings.backupRunning") : t("common.createBackup")}
                </Button>
                {!backups.length && <p className="text-sm text-[var(--color-foreground-muted)]">{t("settings.noBackups")}</p>}
                {backups.map((backup) => (
                  <div key={backup._id} className="rounded-2xl border border-[var(--color-border)] p-4">
                    <p className="font-semibold text-[var(--color-foreground)]">{backup.backupNumber}</p>
                    <p className="text-sm text-[var(--color-foreground-muted)]">
                      {[t(`settings.backupStatus.${backup.status}`), formatDateTime(backup.completedAt || backup.startedAt), formatFileSize(backup.size)].filter(Boolean).join(" · ")}
                    </p>
                    {backup.status === "completed" && (
                      <p className="text-sm text-[var(--color-foreground-muted)]">
                        {backup.encrypted ? t("settings.backupContents", { records: backup.recordCount, collections: backup.collectionCount }) : t("settings.backupNotEncrypted")}
                      </p>
                    )}
                    {backup.status === "completed" && backup.encrypted && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button disabled={Boolean(backupBusy)} onClick={() => runBackup(backup._id, () => downloadFile(`/system/backups/${backup._id}/file`, `${backup.backupNumber}.rhmsbackup`))} size="sm" type="button">
                          {t("settings.downloadBackup")}
                        </Button>
                        <Button disabled={Boolean(backupBusy)} onClick={() => runBackup(backup._id, () => saving.post(`/system/backups/${backup._id}/restore-request`))} size="sm" type="button" variant="secondary">
                          {t("common.requestRestore")}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--color-foreground-muted)]">{t("common.adminOnlyBackupControls")}</p>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
