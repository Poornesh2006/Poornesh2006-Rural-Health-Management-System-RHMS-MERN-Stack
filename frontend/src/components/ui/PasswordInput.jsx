import { forwardRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiEye, FiEyeOff, FiLock } from "react-icons/fi";
import { Input } from "./Input";

/** Password field with a show / hide button. */
export const PasswordInput = forwardRef(function PasswordInput(props, ref) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <Input
      ref={ref}
      icon={FiLock}
      required
      trailing={
        <button
          aria-label={visible ? t("login.hidePassword") : t("login.showPassword")}
          aria-pressed={visible}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-fg-muted hover:text-fg"
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          {visible ? <FiEyeOff size={16} /> : <FiEye size={16} />}
        </button>
      }
      type={visible ? "text" : "password"}
      {...props}
    />
  );
});
