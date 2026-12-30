import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiMessageSquare, FiStar } from "react-icons/fi";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { Textarea } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { Stars } from "../../components/ui/Stars";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { formatDay } from "../../utils/format";
import { n } from "../../utils/names";

const TOPICS = ["waiting_time", "staff", "explanation", "cleanliness"];

/** "How was your visit?" for recent visits, and earlier answers. */
export function PatientFeedbackPage() {
  const { t } = useTranslation();
  const { data, loading, error, reload, setData } = useApi("/me/feedback");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader description={t("feedback.description")} title={t("feedback.title")} />
      {loading && !data ? <SkeletonRows /> : null}
      {error ? <ErrorState description={error} onRetry={reload} /> : null}
      {data && !data.waiting.length && !data.given.length ? <EmptyState description={t("feedback.emptyHint")} icon={FiMessageSquare} title={t("feedback.empty")} /> : null}
      {(data?.waiting || []).map((visit) => (
        <FeedbackForm key={visit.visitRef} onSaved={setData} visit={visit} />
      ))}
      {data?.given.length ? (
        <Card>
          <CardHeader title={t("feedback.earlier")} />
          <CardContent>
            <ul className="divide-y divide-line">
              {data.given.map((item) => (
                <li key={item.id} className="py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-fg">
                      {formatDay(item.visitDate)} · {n(item.doctorName)}
                    </span>
                    <Stars value={item.rating} />
                  </div>
                  {item.comment ? <p className="mt-1 text-fg-secondary">{item.comment}</p> : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function FeedbackForm({ visit, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState({ rating: 0, topics: [], comment: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!form.rating) return setError(t("feedback.chooseStars"));
    setSaving(true);
    try {
      const response = await api.post("/me/feedback", { visitRef: visit.visitRef, ...form });
      toast.success(t("feedback.thanks"));
      return onSaved(response.data.data);
    } catch (failure) {
      return setError(getErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <form className="space-y-4" onSubmit={submit}>
        <div>
          <h2 className="font-semibold text-fg">{t("feedback.question", { doctor: n(visit.doctorName) })}</h2>
          <p className="text-sm text-fg-muted">{formatDay(visit.visitDate)}</p>
        </div>
        <fieldset>
          <legend className="sr-only">{t("feedback.rating")}</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((stars) => (
              <label key={stars} className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-hover has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--color-primary)]">
                <input
                  checked={form.rating === stars}
                  className="sr-only"
                  name={`rating-${visit.visitRef}`}
                  onChange={() => {
                    setForm({ ...form, rating: stars });
                    setError("");
                  }}
                  type="radio"
                />
                <FiStar aria-hidden="true" className={stars <= form.rating ? "fill-[var(--color-warning)] text-warning" : "text-fg-muted"} size={28} />
                <span className="sr-only">{t("feedback.stars", { count: stars })}</span>
              </label>
            ))}
          </div>
          {error ? (
            <p className="mt-1 text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </fieldset>
        {form.rating ? (
          <>
            <fieldset>
              <legend className="text-sm font-medium text-fg">{form.rating >= 4 ? t("feedback.whatWasGood") : t("feedback.whatToImprove")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {TOPICS.map((topic) => {
                  const on = form.topics.includes(topic);
                  return (
                    <button
                      key={topic}
                      aria-pressed={on}
                      className={`min-h-11 rounded-full border px-4 text-sm font-medium ${on ? "border-primary bg-primary-soft text-primary" : "border-line-strong text-fg-secondary hover:bg-surface-hover"}`}
                      onClick={() => setForm({ ...form, topics: on ? form.topics.filter((item) => item !== topic) : [...form.topics, topic] })}
                      type="button"
                    >
                      {t(`feedback.topics.${topic}`)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <Textarea label={t("feedback.comment")} maxLength={1000} onChange={(event) => setForm({ ...form, comment: event.target.value })} rows={3} value={form.comment} />
            <Button className="w-full sm:w-auto" loading={saving} size="lg" type="submit">
              {t("feedback.send")}
            </Button>
          </>
        ) : null}
      </form>
    </Card>
  );
}
