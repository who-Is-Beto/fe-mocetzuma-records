import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Img } from "./Img";

type Props = {
  images: string[];
  title: string;
  /** Photo to open on. */
  index: number;
  onClose: () => void;
};

type View = { scale: number; x: number; y: number };
const FIT: View = { scale: 1, x: 0, y: 0 };
const MAX = 5;
const SWIPE = 60; // px sideways, at normal size, to change photo

const buttonClass =
  "flex h-12 w-12 items-center justify-center rounded-full bg-cream/15 text-2xl leading-none text-cream backdrop-blur-sm transition hover:bg-cream/30 disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange";

/**
 * A product's photos full screen. Pinch, mouse wheel, double tap / click or
 * the buttons zoom towards that point; drag moves around; at normal size a
 * swipe or the arrows change photo. A native <dialog>: Esc closes it and
 * focus stays inside, then goes back to the photo.
 */
export function ImageZoom({ images, title, index, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ startX: 0, moved: false, pinched: false });
  const [current, setCurrent] = useState(index);
  const [view, setView] = useState(FIT);
  const [touching, setTouching] = useState(false);
  const many = images.length > 1;

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    // The page behind doesn't scroll while it's open.
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
      dialog?.close();
      // The dialog leaves the page with this, so the browser can't return the focus itself.
      opener?.focus({ preventScroll: true });
    };
  }, []);

  /** Never past the photo's edges, nor smaller than the screen fit. */
  const clamp = ({ scale, x, y }: View): View => {
    const s = Math.min(MAX, Math.max(1, scale));
    const maxX = ((stageRef.current?.clientWidth ?? 0) * (s - 1)) / 2;
    const maxY = ((stageRef.current?.clientHeight ?? 0) * (s - 1)) / 2;
    return { scale: s, x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) };
  };

  /** Zoom keeping the point under the finger / cursor still. */
  const zoomAt = (factor: number, clientX?: number, clientY?: number) =>
    setView((v) => {
      const box = stageRef.current?.getBoundingClientRect();
      const px = box && clientX !== undefined ? clientX - box.left - box.width / 2 : 0;
      const py = box && clientY !== undefined ? clientY - box.top - box.height / 2 : 0;
      const scale = Math.min(MAX, Math.max(1, v.scale * factor));
      const k = scale / v.scale;
      return clamp({ scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
    });

  const go = (step: number) => {
    if (!many) return;
    setView(FIT);
    setCurrent((i) => (i + step + images.length) % images.length);
  };

  // Wheel needs a non-passive listener to keep the browser from zooming the page.
  const zoomRef = useRef(zoomAt);
  useEffect(() => {
    zoomRef.current = zoomAt;
  });
  useEffect(() => {
    const stage = stageRef.current;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomRef.current(Math.exp(-event.deltaY / 300), event.clientX, event.clientY);
    };
    stage?.addEventListener("wheel", onWheel, { passive: false });
    return () => stage?.removeEventListener("wheel", onWheel);
  }, []);

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) gesture.current = { startX: event.clientX, moved: false, pinched: false };
    else gesture.current.pinched = true;
    setTouching(true);
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const last = pointers.current.get(event.pointerId);
    if (!last) return;
    const now = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, now);
    if (Math.abs(event.clientX - gesture.current.startX) > 8) gesture.current.moved = true;
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y) || 1;
      zoomAt(Math.hypot(now.x - other.x, now.y - other.y) / before, (now.x + other.x) / 2, (now.y + other.y) / 2);
    } else {
      setView((v) => (v.scale > 1 ? clamp({ ...v, x: v.x + now.x - last.x, y: v.y + now.y - last.y }) : v));
    }
  };
  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size) return;
    setTouching(false);
    const dx = event.clientX - gesture.current.startX;
    if (event.type === "pointerup" && view.scale === 1 && !gesture.current.pinched && Math.abs(dx) > SWIPE) go(dx < 0 ? 1 : -1);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Fotos de ${title}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(1);
        else if (event.key === "ArrowLeft") go(-1);
        else if (event.key === "+" || event.key === "=") zoomAt(1.5);
        else if (event.key === "-") zoomAt(1 / 1.5);
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none animate-overlay-in overflow-hidden bg-charcoal p-0 text-cream"
    >
      <div
        ref={stageRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={(event) => (view.scale > 1 ? setView(FIT) : zoomAt(2.5, event.clientX, event.clientY))}
        className={`absolute inset-0 touch-none select-none ${view.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
      >
        <Img
          key={images[current]}
          src={images[current]}
          alt={many ? `${title}, foto ${current + 1} de ${images.length}` : title}
          width={1600}
          priority
          placeholder={false}
          draggable={false}
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
            transition: touching ? "none" : "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)"
          }}
          className="pointer-events-none h-full w-full object-contain"
        />
      </div>

      <button type="button" onClick={onClose} aria-label="Cerrar" className={`${buttonClass} absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))]`}>
        ×
      </button>
      {many && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Foto anterior" className={`${buttonClass} absolute left-3 top-1/2 hidden -translate-y-1/2 sm:flex`}>‹</button>
          <button type="button" onClick={() => go(1)} aria-label="Foto siguiente" className={`${buttonClass} absolute right-3 top-1/2 hidden -translate-y-1/2 sm:flex`}>›</button>
        </>
      )}
      <div className="absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] flex items-center justify-center gap-3">
        <button type="button" onClick={() => zoomAt(1 / 1.5)} disabled={view.scale <= 1} aria-label="Alejar" className={buttonClass}>−</button>
        <span aria-live="polite" className="min-w-[4.5rem] rounded-pill bg-charcoal/70 px-3 py-1.5 text-center text-sm font-semibold tabular-nums">
          {many ? `${current + 1} / ${images.length}` : `${Math.round(view.scale * 100)}%`}
        </span>
        <button type="button" onClick={() => zoomAt(1.5)} disabled={view.scale >= MAX} aria-label="Acercar" className={buttonClass}>+</button>
      </div>
    </dialog>
  );
}
