import { useTranslation } from "react-i18next";

/** Who made the project, exactly as saved in the database; names stay in English. */
export function ProjectCredits({ project }) {
  const { t } = useTranslation();
  if (!project) return null;
  return (
    <div>
      <p className="font-semibold text-fg" lang="en">
        {project.name}
      </p>
      <p className="mt-1 text-fg-secondary" lang="en">
        {project.department}
      </p>
      <h3 className="mt-4 font-semibold text-fg">{t("project.team")}</h3>
      <ul className="mt-2 space-y-1.5 text-fg-secondary" lang="en">
        {project.team.map((person) => (
          <li key={person.registerNumber}>
            <span className="tabular-nums">{person.registerNumber}</span> – <span className="font-medium text-fg">{person.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
