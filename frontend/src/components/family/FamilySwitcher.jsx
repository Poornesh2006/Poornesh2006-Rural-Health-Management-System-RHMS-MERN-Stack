import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { FiCheck, FiChevronDown, FiUsers } from "react-icons/fi";
import { useFamily } from "../../context/FamilyContext";
import { useDismiss } from "../../hooks/useDismiss";
import { initialsOf, n } from "../../utils/names";

const avatar = initialsOf;

/**
 * "Viewing: Amma ▾" in the top bar (patient app only). Lists you and the
 * family members you manage, plus a link to the Family screen.
 */
export function FamilySwitcher() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { enabled, family, activeMembers, viewingMember, switchTo } = useFamily();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  if (!enabled || !family.me) return null;

  const current = viewingMember ? n(viewingMember.displayName) : t("family.me");
  const choose = (patientId) => {
    switchTo(patientId);
    setOpen(false);
    navigate("/");
  };

  const item = (key, label, sublabel, selected, onClick) => (
    <li key={key}>
      <button
        aria-current={selected || undefined}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-hover ${selected ? "bg-primary-soft" : ""}`}
        onClick={onClick}
        role="menuitem"
        type="button"
      >
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft font-bold text-primary">
          {avatar(label)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-fg">{label}</span>
          {sublabel ? <span className="block truncate text-xs text-fg-muted">{sublabel}</span> : null}
        </span>
        {selected ? <FiCheck aria-hidden="true" className="text-primary" size={16} /> : null}
      </button>
    </li>
  );

  return (
    <div className="relative" ref={ref}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t("family.switcherLabel", { name: current })}
        className={`flex h-10 max-w-[11rem] items-center gap-2 rounded-lg border px-2 text-sm font-medium transition-colors sm:max-w-[14rem] ${
          viewingMember ? "border-primary bg-primary-soft text-primary" : "border-line-strong text-fg hover:bg-surface-hover"
        }`}
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <FiUsers aria-hidden="true" className="shrink-0" size={16} />
        <span aria-hidden="true" className="hidden text-fg-muted sm:inline">{t("family.viewing")}</span>
        <span className="truncate">{current}</span>
        <FiChevronDown aria-hidden="true" className="shrink-0" size={14} />
      </button>

      {open ? (
        <div className="fixed inset-x-3 top-[calc(var(--topbar-height)+0.5rem)] z-30 rounded-xl border border-line bg-surface p-2 shadow-lg sm:absolute sm:inset-x-auto sm:left-0 sm:top-12 sm:w-72">
          <ul className="space-y-1" role="menu">
            {item("me", t("family.me"), n(family.me.fullName), !viewingMember, () => choose(""))}
            {activeMembers.map((member) =>
              item(
                member.linkId,
                n(member.displayName),
                [t(`family.relations.${member.relation}`), member.patient?.age != null ? t("family.age", { age: member.patient.age }) : ""].filter(Boolean).join(" · "),
                viewingMember?.linkId === member.linkId,
                () => choose(member.patient.patientId),
              ),
            )}
          </ul>
          <div className="mt-2 border-t border-line pt-2">
            <button
              className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-primary hover:bg-surface-hover"
              onClick={() => {
                setOpen(false);
                navigate("/family");
              }}
              type="button"
            >
              {t("family.manage")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Coloured strip under the top bar while viewing someone else's record. */
export function ViewingBanner() {
  const { t } = useTranslation();
  const { viewingMember, switchTo } = useFamily();
  if (!viewingMember) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary bg-primary-soft px-4 py-2 text-sm text-fg" role="status">
      <span>
        {t("family.viewingBanner", { name: n(viewingMember.displayName) })}
        {viewingMember.patient?.fullName && viewingMember.patient.fullName !== viewingMember.displayName ? (
          <span className="text-fg-muted"> ({n(viewingMember.patient.fullName)})</span>
        ) : null}
      </span>
      <button className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => switchTo("")} type="button">
        {t("family.backToMe")}
      </button>
    </div>
  );
}
