import { useEffect } from "react";

/** Sets the browser tab title: "Bills · RHMS". */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · RHMS` : "RHMS — Rural Health Management System";
  }, [title]);
}
