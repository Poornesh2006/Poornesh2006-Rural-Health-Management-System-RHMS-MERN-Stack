import { useEffect } from "react";

/**
 * Closes a popover/menu when the user clicks outside it or presses Escape.
 * `ref` should wrap both the trigger button and the popover.
 */
export function useDismiss(ref, open, onDismiss) {
  useEffect(() => {
    if (!open) return undefined;

    function handlePointer(event) {
      if (ref.current && !ref.current.contains(event.target)) onDismiss();
    }
    function handleKey(event) {
      if (event.key === "Escape") onDismiss();
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [ref, open, onDismiss]);
}
