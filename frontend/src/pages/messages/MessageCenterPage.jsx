import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../../components/ui/PageHeader";
import { Tabs } from "../../components/ui/Tabs";
import { useApi } from "../../hooks/useApi";
import { Announcements } from "./Announcements";
import { DoNotContact } from "./DoNotContact";
import { MessageLog } from "./MessageLog";
import { MessageTemplates } from "./MessageTemplates";

const TABS = ["log", "announcements", "templates", "blocks"];

/** Admin: every message the clinic sends, its wording, announcements and blocked contacts. */
export function MessageCenterPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "log";
  const templates = useApi("/messages/templates");
  const codes = useMemo(() => [...new Set((templates.data || []).map((row) => row.templateCode))], [templates.data]);

  return (
    <div className="space-y-6">
      <PageHeader description={t("messageCenter.description")} title={t("messageCenter.title")} />
      <Tabs ariaLabel={t("messageCenter.title")} items={TABS.map((value) => ({ value, label: t(`messageCenter.tabs.${value}`) }))} onChange={(value) => setParams(value === "log" ? {} : { tab: value }, { replace: true })} value={tab} />
      {tab === "log" ? <MessageLog codes={codes} /> : null}
      {tab === "announcements" ? <Announcements /> : null}
      {tab === "templates" ? <MessageTemplates templates={templates} /> : null}
      {tab === "blocks" ? <DoNotContact /> : null}
    </div>
  );
}
