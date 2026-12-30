import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-xl">
        <EmptyState
          action={
            <Link to="/">
              <Button asChild size="lg">
                {t("statusPages.home")}
              </Button>
            </Link>
          }
          description={t("statusPages.notFoundHint")}
          heading="h1"
          title={t("statusPages.notFound")}
        />
      </div>
    </div>
  );
}

export function AccessDeniedPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <EmptyState
        action={
          <Link to="/">
            <Button asChild size="lg">
              {t("statusPages.home")}
            </Button>
          </Link>
        }
        description={t("statusPages.deniedHint")}
        heading="h1"
        title={t("statusPages.denied")}
      />
    </div>
  );
}

export function LoadingPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <EmptyState title={t("statusPages.loading")} />
    </div>
  );
}
