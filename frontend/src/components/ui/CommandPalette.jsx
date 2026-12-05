import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FiArrowRight, FiSearch } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { Dialog } from "./Dialog";
import { Spinner } from "./Spinner";
import { flattenNavigation } from "../../config/navigation";
import { cn } from "../../lib/cn";

/**
 * Global search (Ctrl/⌘ + K): jump to any screen the user can open, or find
 * patients/records via the backend search. Arrow keys + Enter to choose.
 */
export function CommandPalette({ open, onClose }) {
  const [query, setQuery] = useState("");
  const [remoteResults, setRemoteResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { isAuthenticated, user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const commands = useMemo(() => flattenNavigation(undefined, user?.role), [user?.role]);

  const filteredCommands = useMemo(() => {
    const lowered = query.trim().toLowerCase();
    return commands.filter((command) => !lowered || t(command.labelKey).toLowerCase().includes(lowered)).slice(0, lowered ? 6 : 8);
  }, [commands, query, t]);

  const results = useMemo(
    () => [
      ...remoteResults.map((item) => ({ type: "record", to: item.route, title: item.title, subtitle: `${item.section} · ${item.subtitle || ""}`, key: `${item.section}-${item.id}` })),
      ...filteredCommands.map((item) => ({ type: "page", to: item.to, title: t(item.labelKey), icon: item.icon, key: item.to })),
    ],
    [filteredCommands, remoteResults, t],
  );

  useEffect(() => setActiveIndex(0), [query, remoteResults.length]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    // Record search is a staff feature; patients only search screens.
    if (!open || !isAuthenticated || user?.role === "patient" || query.trim().length < 2) {
      setRemoteResults([]);
      setSearching(false);
      return undefined;
    }

    setSearching(true);
    const timeout = window.setTimeout(async () => {
      try {
        const response = await api.get("/operations/search", { params: { q: query.trim() } });
        const sections = response.data.data || {};
        setRemoteResults(Object.entries(sections).flatMap(([section, entries]) => (entries || []).map((entry) => ({ ...entry, section }))));
      } catch {
        setRemoteResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [isAuthenticated, open, query, user?.role]);

  // Ctrl/⌘ + K toggles search from anywhere.
  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onClose((current) => !current);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function choose(result) {
    if (!result?.to) return;
    onClose(false);
    navigate(result.to);
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(results[activeIndex]);
    }
  }

  return (
    <Dialog onClose={() => onClose(false)} open={open} size="md" title={t("common.search")}>
      <div className="relative">
        <FiSearch aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" size={18} />
        <input
          aria-activedescendant={results[activeIndex] ? `cmd-${activeIndex}` : undefined}
          aria-autocomplete="list"
          aria-controls="command-results"
          aria-label={t("header.searchPlaceholder")}
          className="h-12 w-full rounded-lg border border-line-strong bg-surface pl-10 pr-10 text-base text-fg"
          data-autofocus
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t("header.searchPlaceholder")}
          role="combobox"
          aria-expanded="true"
          type="search"
          value={query}
        />
        {searching ? <Spinner className="absolute right-3 top-1/2 -translate-y-1/2 text-primary" size={18} /> : null}
      </div>

      <ul className="mt-3 max-h-[50vh] space-y-1 overflow-y-auto" id="command-results" role="listbox">
        {results.map((result, index) => {
          const Icon = result.icon;
          return (
            <li key={result.key} aria-selected={index === activeIndex} id={`cmd-${index}`} role="option">
              <button
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm",
                  index === activeIndex ? "bg-primary-soft text-primary" : "text-fg hover:bg-surface-hover",
                )}
                onClick={() => choose(result)}
                onMouseEnter={() => setActiveIndex(index)}
                tabIndex={-1}
                type="button"
              >
                {Icon ? <Icon aria-hidden="true" className="shrink-0" size={16} /> : <FiSearch aria-hidden="true" className="shrink-0" size={16} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{result.title}</span>
                  {result.subtitle ? <span className="block truncate text-xs text-fg-muted">{result.subtitle}</span> : null}
                </span>
                <FiArrowRight aria-hidden="true" className="shrink-0 opacity-60" size={14} />
              </button>
            </li>
          );
        })}
      </ul>

      {!results.length && !searching ? <p className="py-6 text-center text-sm text-fg-muted">{t("common.noResults")}</p> : null}
      <p className="mt-3 hidden text-xs text-fg-muted sm:block">↑ ↓ to move · Enter to open · Esc to close</p>
    </Dialog>
  );
}
