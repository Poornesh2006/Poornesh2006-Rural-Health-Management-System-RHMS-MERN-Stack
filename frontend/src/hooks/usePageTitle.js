import { useEffect } from "react";

/** The project's full name; a proper name, so it is the same in every language. */
export const PROJECT_NAME = "RHMS – Rural Primary Health and Visit History Management System";

/** Sets the browser tab title: "Bills · RHMS". */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · RHMS` : PROJECT_NAME;
  }, [title]);
}
