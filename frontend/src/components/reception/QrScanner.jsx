import jsQR from "jsqr";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiCameraOff } from "react-icons/fi";

/**
 * Reads a QR code with the camera (works in every browser, including iPhone).
 * Pictures stay on this device. Calls onCode once and then stops looking.
 */
export function QrScanner({ onCode }) {
  const { t } = useTranslation();
  const videoRef = useRef(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let stream;
    let timer;
    let stopped = false;
    const canvas = document.createElement("canvas");

    function look() {
      const video = videoRef.current;
      if (stopped || !video) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const scale = Math.min(1, 640 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const picture = context.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(picture.data, picture.width, picture.height, { inversionAttempts: "dontInvert" });
        if (found?.data) {
          stopped = true;
          navigator.vibrate?.(80);
          onCodeRef.current(found.data);
          return;
        }
      }
      timer = window.setTimeout(look, 150);
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) return setProblem("unsupported");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) return stream.getTracks().forEach((track) => track.stop());
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        return look();
      } catch (error) {
        return stopped ? undefined : setProblem(error.name === "NotAllowedError" ? "denied" : "unsupported");
      }
    }
    start();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  if (problem) {
    return (
      <p className="flex items-center gap-2 rounded-lg bg-warning-soft p-4 text-sm text-warning" role="alert">
        <FiCameraOff aria-hidden="true" className="shrink-0" /> {t(`checkIn.camera.${problem}`)}
      </p>
    );
  }
  return (
    <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-xl bg-black">
      <video ref={videoRef} aria-label={t("checkIn.cameraView")} className="h-full w-full object-cover" muted playsInline />
      <span aria-hidden="true" className="pointer-events-none absolute inset-10 rounded-xl border-4 border-white/80" />
    </div>
  );
}
