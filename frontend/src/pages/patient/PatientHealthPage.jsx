import { useTranslation } from "react-i18next";
import { HealthPanel } from "../../components/health/HealthPanel";
import { useFamily } from "../../context/FamilyContext";
import { n } from "../../utils/names";

/**
 * "My health": the patient's own BP, sugar, weight, temperature and pulse
 * readings, with charts and the doctor's tracking plan. When a family
 * manager is viewing a member, the same page shows that member's readings
 * (the API decides whose, from the login and the family link).
 */
export function PatientHealthPage() {
  const { t } = useTranslation();
  const { viewingMember } = useFamily();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="ui-heading">{viewingMember ? t("health.titleFor", { name: n(viewingMember.displayName) }) : t("health.title")}</h1>
        <p className="mt-1 text-sm text-fg-secondary">{t("health.pageDescription")}</p>
      </header>
      <HealthPanel basePath="/me" />
    </div>
  );
}
