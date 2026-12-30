import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ProjectCredits } from "../../components/ProjectCredits";
import { Button } from "../../components/ui/Button";
import { useApi } from "../../hooks/useApi";
import { ContactList, PublicLayout } from "../../layouts/PublicLayout";

/** About, Privacy and Terms share one readable layout; the text lives in the language files. */
function InfoPage({ page, action = false, credits = false }) {
  const { t } = useTranslation();
  const { data } = useApi("/public/clinic");
  const clinic = data?.clinic;
  const sections = t(`${page}.sections`, { returnObjects: true, clinic: clinic?.name || t("site.clinic") });

  return (
    <PublicLayout clinic={clinic} title={t(`${page}.title`)}>
      <article className="safe-x mx-auto max-w-3xl py-10 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight text-fg">{t(`${page}.title`)}</h1>
        <p className="mt-3 text-lg text-fg-secondary">{t(`${page}.intro`, { clinic: clinic?.name || t("site.clinic") })}</p>
        {(Array.isArray(sections) ? sections : []).map((section) => (
          <section key={section.title} className="mt-8">
            <h2 className="text-xl font-semibold text-fg">{section.title}</h2>
            {section.text ? <p className="mt-2 leading-relaxed text-fg-secondary">{section.text}</p> : null}
            {section.items ? (
              <ul className="mt-2 list-disc space-y-2 pl-5 leading-relaxed text-fg-secondary">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        {clinic ? (
          <section className="mt-8">
            <h2 className="text-xl font-semibold text-fg">{t("site.contact")}</h2>
            <div className="mt-2">
              <ContactList clinic={clinic} large />
            </div>
          </section>
        ) : null}
        {credits && data?.project ? (
          <section className="mt-8">
            <h2 className="text-xl font-semibold text-fg">{t("project.title")}</h2>
            <div className="mt-2">
              <ProjectCredits project={data.project} />
            </div>
          </section>
        ) : null}
        {action ? (
          <Link className="mt-8 inline-block w-full sm:w-auto" to="/signup">
            <Button asChild className="w-full" size="lg">
              {t("login.createAccount")}
            </Button>
          </Link>
        ) : null}
      </article>
    </PublicLayout>
  );
}

export const AboutPage = () => <InfoPage action credits page="aboutPage" />;
export const PrivacyPage = () => <InfoPage page="privacyPage" />;
export const TermsPage = () => <InfoPage page="termsPage" />;
