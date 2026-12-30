import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FiMessageSquare } from "react-icons/fi";
import { BarList } from "../../components/charts/Charts";
import { Badge } from "../../components/ui/Badge";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { FilterBar } from "../../components/ui/FilterBar";
import { PageHeader } from "../../components/ui/PageHeader";
import { Pagination } from "../../components/ui/Pagination";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { Stars } from "../../components/ui/Stars";
import { useApi } from "../../hooks/useApi";
import { formatDay } from "../../utils/format";
import { n } from "../../utils/names";

/** What patients said after their visits. Doctors see feedback about their own visits. */
export function FeedbackPage() {
  const { t } = useTranslation();
  const [rating, setRating] = useState(null);
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi("/feedback", { rating, page });

  return (
    <div className="space-y-6">
      <PageHeader description={t("feedback.staffDescription")} title={t("feedback.staffTitle")} />
      {loading && !data ? <SkeletonRows /> : null}
      {error ? <ErrorState description={error} onRetry={reload} /> : null}
      {data && !data.answers ? <EmptyState description={t("feedback.staffEmptyHint")} icon={FiMessageSquare} title={t("feedback.staffEmpty")} /> : null}
      {data?.answers ? (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader title={t("feedback.average")} />
              <CardContent>
                <p className="ui-stat text-4xl font-bold text-fg">{data.average}</p>
                <Stars size={20} value={data.average} />
                <p className="mt-2 text-sm text-fg-muted">{t("feedback.answers", { count: data.answers })}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader title={t("feedback.spread")} />
              <CardContent>
                <BarList items={data.spread.map((row) => ({ name: t("feedback.stars", { count: row.stars }), value: row.count }))} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader title={t("feedback.topicsTitle")} />
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-fg-muted">
                      <th className="pb-2 font-medium" scope="col">{t("feedback.topic")}</th>
                      <th className="pb-2 text-right font-medium" scope="col">{t("feedback.good")}</th>
                      <th className="pb-2 text-right font-medium" scope="col">{t("feedback.poor")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topics.map((row) => (
                      <tr key={row.topic} className="border-t border-line">
                        <td className="py-2 text-fg">{t(`feedback.topics.${row.topic}`)}</td>
                        <td className="py-2 text-right tabular-nums text-fg">{row.good}</td>
                        <td className="py-2 text-right tabular-nums text-fg">{row.poor}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
          <FilterBar
            filters={[5, 4, 3, 2, 1].map((stars) => ({ value: stars, label: t("feedback.stars", { count: stars }) }))}
            onChange={(value) => {
              setRating(value);
              setPage(1);
            }}
            value={rating}
          />
          <ul className="space-y-3">
            {data.items.map((item) => (
              <Card key={item.id} as="li">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Stars value={item.rating} />
                  <span className="text-sm text-fg-muted">{formatDay(item.visitDate)}</span>
                </div>
                {item.comment ? <p className="mt-2 whitespace-pre-wrap text-fg">{item.comment}</p> : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.topics.map((topic) => (
                    <Badge key={topic} tone={item.rating >= 4 ? "success" : "warning"}>
                      {t(`feedback.topics.${topic}`)}
                    </Badge>
                  ))}
                </div>
                <p className="mt-2 text-sm text-fg-muted">
                  <Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to={`/patients/${item.patientId}`}>
                    {n(item.patientName)}
                  </Link>
                  {item.doctorName ? ` · ${n(item.doctorName)}` : ""}
                </p>
              </Card>
            ))}
          </ul>
          <Pagination limit={20} onChange={setPage} page={page} total={data.pagination.total} />
        </>
      ) : null}
    </div>
  );
}
