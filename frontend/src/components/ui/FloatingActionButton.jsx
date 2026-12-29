import { Link } from "react-router-dom";
import { FiPlus } from "react-icons/fi";

/** Primary "add" action pinned bottom-right on phones only (desktop shows it in the page header). */
export function FloatingActionButton({ to, label }) {
  return (
    <Link
      aria-label={label}
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-fg-inverse shadow-float transition-colors hover:bg-primary-hover md:hidden"
      to={to}
    >
      <FiPlus aria-hidden="true" size={22} />
    </Link>
  );
}
