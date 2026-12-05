import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FiChevronRight } from "react-icons/fi";

export function Breadcrumbs({ items = [] }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("ui.breadcrumb")}>
      <ol className="flex flex-wrap items-center gap-1 text-sm text-fg-muted">
        {items.map((item, index) => (
          <li key={`${item.to}-${index}`} className="flex items-center gap-1">
            {index > 0 ? <FiChevronRight aria-hidden="true" size={14} /> : null}
            {index === items.length - 1 ? (
              <span aria-current="page" className="font-medium text-fg-secondary">
                {item.label}
              </span>
            ) : (
              <Link className="rounded hover:text-primary hover:underline" to={item.to}>
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
