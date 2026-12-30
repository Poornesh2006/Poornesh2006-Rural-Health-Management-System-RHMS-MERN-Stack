import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { FiCheckCircle } from "react-icons/fi";
import { Toggle } from "../../components/settings/Toggle";
import { Button } from "../../components/ui/Button";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getErrorMessage } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { AuthLayout } from "../../layouts/AuthLayout";
import { api } from "../../services/api";

/** Opened from the "stop these messages" link in every email and SMS. No sign-in needed. */
export function MessageChoicesPage() {
  const { token } = useParams();
  const { t } = useTranslation();
  const url = `/public/message-choices/${encodeURIComponent(token)}`;
  const { data, loading, error, setData } = useApi(url);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState("");

  async function save(channels) {
    setSaving(true);
    setProblem("");
    try {
      const response = await api.put(url, channels);
      setData(response.data.data);
      setSaved(true);
    } catch (failure) {
      setProblem(getErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthLayout description={data ? t("stop.description", { name: data.firstName }) : ""} error={problem || error} title={t("stop.title")}>
      {loading ? <LoadingBlock label={t("common.loading")} /> : null}
      {data ? (
        <div className="space-y-4">
          <div className="divide-y divide-line">
            {["email", "sms", "whatsapp"].map((channel) => (
              <Toggle
                key={channel}
                checked={data.channels[channel]}
                hint={t(`stop.${channel}Hint`)}
                id={`stop-${channel}`}
                label={t(`reminderChannels.${channel}`)}
                onChange={(value) => {
                  setSaved(false);
                  setData((current) => ({ ...current, channels: { ...current.channels, [channel]: value } }));
                }}
              />
            ))}
          </div>
          {saved ? (
            <p className="flex items-center gap-2 rounded-lg bg-success-soft p-3 text-sm text-success" role="status">
              <FiCheckCircle aria-hidden="true" /> {t("stop.saved")}
            </p>
          ) : null}
          <Button className="w-full" loading={saving} onClick={() => save(data.channels)} size="lg">
            {t("stop.save")}
          </Button>
          <Button className="w-full" disabled={saving} onClick={() => save({ email: false, sms: false, whatsapp: false })} size="lg" variant="secondary">
            {t("stop.all")}
          </Button>
          <p className="text-sm text-fg-muted">{t("stop.note")}</p>
        </div>
      ) : null}
    </AuthLayout>
  );
}
