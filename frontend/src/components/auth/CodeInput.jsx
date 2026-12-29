import { forwardRef, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "../ui/Input";

const WAIT_SECONDS = 45;

/** The 6-digit code field with a "send again" button that waits 45 seconds between sends. */
export const CodeInput = forwardRef(function CodeInput({ value, onChange, error, onResend, sentTo }, ref) {
  const { t } = useTranslation();
  const [wait, setWait] = useState(WAIT_SECONDS);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = window.setTimeout(() => setWait((current) => current - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  return (
    <div>
      <p className="mb-4 rounded-lg bg-info-soft p-3 text-sm text-info" role="status">
        {t("oneTimeCode.sent", { to: sentTo })}
      </p>
      <Input
        ref={ref}
        autoComplete="one-time-code"
        autoFocus
        className="text-center text-lg font-semibold tracking-[0.4em]"
        error={error}
        inputMode="numeric"
        label={t("oneTimeCode.label")}
        maxLength={6}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
        required
        value={value}
      />
      <button
        className="mt-1 min-h-11 text-sm font-medium text-primary underline-offset-2 hover:underline disabled:text-fg-muted disabled:no-underline"
        disabled={wait > 0}
        onClick={() => {
          setWait(WAIT_SECONDS);
          onResend();
        }}
        type="button"
      >
        {wait > 0 ? t("oneTimeCode.wait", { seconds: wait }) : t("oneTimeCode.again")}
      </button>
    </div>
  );
});
