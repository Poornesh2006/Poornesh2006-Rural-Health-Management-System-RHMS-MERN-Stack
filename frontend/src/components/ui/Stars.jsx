import { useTranslation } from "react-i18next";
import { FiStar } from "react-icons/fi";

/** A rating as five stars (read out as "4 stars"). */
export function Stars({ value, size = 16 }) {
  const { t } = useTranslation();
  return (
    <span aria-label={t("feedback.stars", { count: value })} className="inline-flex gap-0.5" role="img">
      {[1, 2, 3, 4, 5].map((star) => (
        <FiStar key={star} aria-hidden="true" className={star <= Math.round(value) ? "fill-[var(--color-warning)] text-warning" : "text-fg-muted"} size={size} />
      ))}
    </span>
  );
}
