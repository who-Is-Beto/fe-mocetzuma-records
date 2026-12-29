import { useEffect, useRef, useState, type FormEvent } from "react";
import { createBarcodeDetector } from "../app/lib/barcode";
import { Modal } from "./Modal";

type Props = {
  title?: string;
  onClose: () => void;
  /** A code was read or typed. The scanner stays mounted until the parent closes it. */
  onCode: (code: string) => void;
};

const cameraMessage = (error: unknown) => {
  if (!window.isSecureContext) return "La cámara solo funciona en una página segura (https). Escribe el código abajo.";
  const name = (error as { name?: string })?.name;
  if (name === "NotAllowedError") return "Sin permiso para usar la cámara. Actívalo en el navegador o escribe el código abajo.";
  if (name === "NotFoundError") return "No encontramos una cámara. Escribe el código abajo.";
  return "No pudimos abrir la cámara. Escribe el código abajo.";
};

/** Reads a product barcode with the camera; the code can also be typed (or come from a USB reader). */
export function BarcodeScanner({ title = "Escanear código de barras", onClose, onCode }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [message, setMessage] = useState("");
  const [typed, setTyped] = useState("");
  const onCodeRef = useRef(onCode);
  useEffect(() => {
    onCodeRef.current = onCode;
  });

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer = 0;

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera API");
        const [camera, detector] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
          }).then((s) => {
            stream = s;
            if (stopped) s.getTracks().forEach((track) => track.stop());
            return s;
          }),
          createBarcodeDetector()
        ]);
        const video = videoRef.current;
        if (stopped || !video) return;
        video.srcObject = camera;
        await video.play();
        setStatus("scanning");
        const look = async () => {
          if (stopped) return;
          // A frame that can't be read is normal: try the next one.
          const found = video.readyState >= 2 ? await detector.detect(video).catch(() => []) : [];
          if (stopped) return;
          const code = found[0]?.rawValue;
          if (code) {
            stopped = true;
            navigator.vibrate?.(60);
            onCodeRef.current(code);
            return;
          }
          timer = window.setTimeout(() => void look(), 120);
        };
        void look();
      } catch (error) {
        // The camera may have opened even if the reader failed to load.
        stream?.getTracks().forEach((track) => track.stop());
        if (stopped) return;
        setMessage(cameraMessage(error));
        setStatus("error");
      }
    };
    void start();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim()) onCode(typed.trim());
  };

  return (
    <Modal open onClose={onClose} labelledBy="scanner-title" variant="sheet">
      <div className="flex items-center justify-between gap-3">
        <h2 id="scanner-title" className="font-display text-lg text-denim">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-11 w-11 items-center justify-center rounded-full text-xl text-navy/70 hover:bg-navy/5">
          ×
        </button>
      </div>

      {status === "error" ? (
        <p role="alert" className="mt-3 rounded-2xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-navy">{message}</p>
      ) : (
        <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-2xl bg-charcoal">
          <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
          {/* Where to put the code: a clear window with a sweeping line */}
          <div aria-hidden="true" className="absolute inset-x-[10%] inset-y-[28%] overflow-hidden rounded-xl shadow-[0_0_0_999px_rgba(27,31,42,0.5)] ring-2 ring-sun">
            {status === "scanning" && <span className="scan-line absolute inset-x-0 top-0 h-0.5 bg-orange shadow-[0_0_12px_2px_#f4903c]" />}
          </div>
          <p role="status" className="absolute inset-x-0 bottom-3 text-center text-sm font-semibold text-cream">
            {status === "starting" ? "Abriendo la cámara…" : "Apunta al código de barras"}
          </p>
        </div>
      )}

      <form onSubmit={submit} className="mt-4 flex items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-semibold text-navy">
          O escribe el código
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            inputMode="numeric"
            autoComplete="off"
            placeholder="7501234567890"
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-navy/15 bg-white px-3 text-base font-normal tabular-nums outline-none transition focus:border-orange focus:ring-2 focus:ring-orange/30"
          />
        </label>
        <button type="submit" disabled={!typed.trim()} className="min-h-[48px] rounded-xl bg-navy px-5 text-sm font-semibold text-cream transition hover:bg-denim disabled:opacity-40">
          Buscar
        </button>
      </form>
    </Modal>
  );
}

/** Button that opens a scanner; `className` sizes it next to a search box. */
export function ScanButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-semibold text-cream transition hover:bg-denim focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange ${className}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="h-5 w-5">
        <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10.5 8v8M14 8v8M17 8v8" />
      </svg>
      Escanear
    </button>
  );
}
