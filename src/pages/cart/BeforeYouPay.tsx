import { useState, type CSSProperties } from "react";
import type { Record as AlbumRecord } from "../../app/domain/album";
import { getEffectivePrice } from "../../app/domain/album";
import { currency } from "../../app/lib/format";
import { extractErrorMessage } from "../../app/lib/httpClient";
import { Img } from "../../components/Img";
import { Spinner } from "../../components/Loader";
import { Modal } from "../../components/Modal";

type Props = {
  open: boolean;
  records: AlbumRecord[];
  /** Adds one to the cart; rejects when it couldn't. */
  onAdd: (record: AlbumRecord) => Promise<void>;
  /** Straight to the payment, as asked. */
  onContinue: () => void;
  /** Back to the cart: closed, or something was added and the total changed. */
  onClose: () => void;
  /** "No volver a mostrar": saves the preference. */
  onTurnOff: () => void;
};

/** One last look before paying: records related to the ones in the cart. */
export function BeforeYouPay({ open, records, onAdd, onContinue, onClose, onTurnOff }: Props) {
  const [busy, setBusy] = useState<AlbumRecord["id"] | null>(null);
  const [added, setAdded] = useState<AlbumRecord["id"][]>([]);
  const [error, setError] = useState("");

  const add = async (record: AlbumRecord) => {
    setBusy(record.id);
    setError("");
    try {
      await onAdd(record);
      setAdded((ids) => [...ids, record.id]);
    } catch (err) {
      setError(extractErrorMessage(err, `No pudimos agregar «${record.title}».`));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="before-pay-title" variant="sheet">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-orange">Antes de pagar</p>
          <h2 id="before-pay-title" className="mt-1 font-display text-xl leading-tight text-denim">Van bien con lo que llevas</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Volver al carrito" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-navy/70 hover:bg-navy/5">
          ×
        </button>
      </div>

      <ul className="no-scrollbar -mx-5 mt-4 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6">
        {records.map((record, index) => {
          const { original, effective, hasDiscount } = getEffectivePrice(record);
          const isAdded = added.includes(record.id);
          return (
            <li
              key={record.id}
              style={{ "--i": index } as CSSProperties}
              className={`reveal flex w-40 shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-cream ring-1 transition ${isAdded ? "ring-2 ring-orange" : "ring-navy/10"}`}
            >
              {record.cover_image_url ? (
                <Img src={record.cover_image_url} thumbs={record.cover_thumbs} alt="" width={160} className="aspect-square w-full object-cover" />
              ) : (
                <span aria-hidden="true" className="flex aspect-square w-full items-center justify-center bg-navy/5 text-3xl">🎵</span>
              )}
              <span className="flex flex-1 flex-col p-3">
                <span className="line-clamp-2 text-sm font-semibold leading-snug text-navy">{record.title}</span>
                <span className="mt-0.5 truncate text-xs text-navy/70">{record.artist?.name ?? record.category?.name}</span>
                <span className="mt-auto pt-2 text-sm font-bold tabular-nums text-denim">
                  {currency(effective)}
                  {hasDiscount && <s className="ml-1.5 text-xs font-normal text-navy/60">{currency(original)}</s>}
                </span>
                <button
                  type="button"
                  disabled={isAdded || busy !== null}
                  onClick={() => void add(record)}
                  aria-label={isAdded ? `${record.title} agregado` : `Agregar ${record.title} al carrito`}
                  className={`mt-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill text-sm font-semibold transition active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange ${
                    isAdded ? "bg-green-100 text-green-800" : "bg-navy text-cream hover:bg-denim disabled:opacity-60"
                  }`}
                >
                  {busy === record.id && <Spinner />}
                  {isAdded ? <span className="success-pop">✓ Agregado</span> : "Agregar"}
                </button>
              </span>
            </li>
          );
        })}
      </ul>

      {error && <p role="alert" className="mt-2 text-sm font-semibold text-coral">{error}</p>}

      <button
        type="button"
        onClick={added.length ? onClose : onContinue}
        disabled={busy !== null}
        className="mt-4 min-h-[52px] w-full rounded-pill bg-orange px-6 text-base font-semibold text-charcoal shadow-panel transition hover:bg-amber active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-60"
      >
        {added.length ? "Ver mi nuevo total" : "Continuar al pago"}
      </button>
      <button type="button" onClick={onTurnOff} className="mt-1 min-h-[44px] w-full text-xs font-semibold text-navy/70 underline underline-offset-4 hover:text-navy">
        No volver a mostrar sugerencias
      </button>
    </Modal>
  );
}
