import { useEffect, useState } from "react";
import { FiClock, FiMail, FiMapPin, FiPhone } from "react-icons/fi";
import { api } from "../../services/api";
import { ProjectCredits } from "../../components/ProjectCredits";
import { Badge } from "../../components/ui/Badge";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader } from "../../components/ui/PageHeader";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { tr } from "../../i18n";
import { departmentName } from "../../utils/doctors";

const SERVICE_KEYS = ["records", "appointments", "care", "reminders", "family", "languages"];

function Detail({ icon: Icon, children }) {
  if (!children) return null;
  return (
    <p className="flex items-start gap-2 text-sm text-fg-secondary">
      <Icon aria-hidden="true" className="mt-0.5 shrink-0 text-fg-muted" size={16} />
      <span>{children}</span>
    </p>
  );
}

/** About: the clinic's own details (from the facilities table) and what the service offers. */
export function AboutProjectPage() {
  const [clinic, setClinic] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .get("/system/clinic")
      .then((response) => setClinic(response.data.data))
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader breadcrumbs={getBreadcrumbs("/about-project")} description={tr("about.description")} eyebrow={tr("about.eyebrow")} title={clinic?.organization || tr("about.title")} />

      <section className="grid gap-6 xl:grid-cols-2">
        {!clinic && !failed ? <LoadingBlock label={tr("common.loading")} /> : null}
        {failed || clinic?.facilities.length === 0 ? <EmptyState description={tr("about.noClinicHint")} title={tr("about.noClinic")} /> : null}
        {clinic?.facilities.map((facility) => (
          <Card key={facility.id}>
            <CardHeader eyebrow={tr(`about.facilityTypes.${facility.type}`, { defaultValue: "" })} title={facility.name} />
            <CardContent className="space-y-3">
              <Detail icon={FiMapPin}>{facility.address}</Detail>
              <Detail icon={FiClock}>{facility.workingHours}</Detail>
              <Detail icon={FiPhone}>{facility.phone}</Detail>
              <Detail icon={FiMail}>{facility.email}</Detail>
              {facility.departments.length ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {facility.departments.map((department) => (
                    <Badge key={department} tone="neutral">
                      {departmentName(department)}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader eyebrow={tr("about.servicesEyebrow")} title={tr("about.servicesTitle")} />
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SERVICE_KEYS.map((key) => (
            <div className="rounded-xl border border-[var(--color-border)] p-4" key={key}>
              <h3 className="text-sm font-semibold text-fg">{tr(`about.services.${key}.title`)}</h3>
              <p className="mt-1 text-sm leading-6 text-fg-muted">{tr(`about.services.${key}.text`)}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {clinic?.project ? (
        <Card>
          <CardHeader title={tr("project.title")} />
          <CardContent className="text-sm">
            <ProjectCredits project={clinic.project} />
          </CardContent>
        </Card>
      ) : null}

      <p className="text-xs text-fg-muted">{tr("about.notice")}</p>
    </div>
  );
}
