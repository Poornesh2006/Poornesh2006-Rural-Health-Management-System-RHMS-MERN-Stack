import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { cn } from "../../lib/cn";

/**
 * The patient's card QR code, drawn in the browser from the code stored on
 * the patient record (patients.qrCodeValue). Nothing is sent to another site.
 */
export function PatientQrCode({ value, label, size = 160, className }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (!value) return undefined;
    QRCode.toDataURL(value, { width: size, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => !cancelled && setSrc(url))
      .catch(() => !cancelled && setSrc(""));
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!src) return null;
  return <img alt={label} className={cn("rounded-xl border border-line bg-white p-2", className)} height={size} src={src} width={size} />;
}
