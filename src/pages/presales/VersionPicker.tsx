import type { PresaleOption } from "../../app/domain/presales";
import { currency } from "../../app/lib/format";
import { Img } from "../../components/Img";
import { piecesLabel } from "../../components/presales/presaleText";
import { maxFor } from "./versionLimits";

type Props = {
  options: PresaleOption[];
  /** Copies picked per version id. */
  quantities: Record<number, number>;
  /** Shown for versions without their own photo. */
  fallbackImage: string | null;
  onChange: (option: PresaleOption, quantity: number) => void;
  /** The version whose photo the page shows big. */
  onFocus: (option: PresaleOption) => void;
};

const stepButton =
  "flex h-11 w-11 items-center justify-center rounded-full bg-white text-lg font-semibold text-navy ring-1 ring-navy/20 transition duration-150 hover:ring-orange active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange motion-reduce:active:scale-100";

/**
 * Every version as a row with its price in plain sight. One tap picks it (one
 * copy); only then does the quantity show up, for whoever wants more.
 */
export function VersionPicker({ options, quantities, fallbackImage, onChange, onFocus }: Props) {
  const several = options.length > 1;
  return (
    <fieldset>
      <legend className="font-display text-lg text-denim">{several ? "Elige tu versión" : "Tu copia"}</legend>
      <ul className="mt-3 space-y-2.5">
        {options.map((o) => {
          const qty = quantities[o.id] ?? 0;
          const max = maxFor(o);
          const out = o.copies_left <= 0;
          const reached = !out && max === 0;
          const picked = qty > 0;
          const image = o.image ?? fallbackImage;
          const set = (next: number) => {
            onChange(o, Math.max(0, Math.min(next, max)));
            onFocus(o);
          };
          return (
            <li
              key={o.id}
              className={`overflow-hidden rounded-2xl transition duration-200 ${
                picked ? "bg-cream shadow-card ring-2 ring-orange" : "bg-white/85 ring-1 ring-navy/15 hover:ring-orange/70"
              } ${out ? "opacity-60" : ""}`}
            >
              <button
                type="button"
                aria-pressed={picked}
                // Tapping a picked one takes it off (with a single version there's nothing else to pick).
                onClick={() => (picked && several ? set(0) : set(Math.max(qty, 1)))}
                disabled={out || reached}
                className="flex w-full items-center gap-3 p-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange disabled:cursor-not-allowed sm:gap-4 sm:p-3"
              >
                <span className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-sand sm:h-20 sm:w-20">
                  {image ? (
                    <Img src={image} alt="" width={80} className={`h-full w-full object-cover ${out ? "grayscale" : ""}`} />
                  ) : (
                    <span className="flex h-full items-center justify-center text-2xl" aria-hidden="true">💿</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-[15px] font-semibold leading-snug text-navy">{o.name}</span>
                  <span className="mt-0.5 block text-xs text-navy/75">
                    {piecesLabel(o.items_inside)}
                    {o.format ? ` · ${o.format}` : ""}
                  </span>
                  <span className={`mt-0.5 block text-xs font-semibold ${out || o.copies_left <= 3 ? "text-coral" : "text-navy/75"}`}>
                    {out ? "Agotado" : reached ? `Ya tienes ${o.bought}, el máximo por persona` : o.copies_left === 1 ? "Queda 1 copia" : `Quedan ${o.copies_left}`}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-lg font-bold tabular-nums leading-tight text-navy sm:text-xl">{currency(o.price)}</span>
                  <span className="block text-xs tabular-nums text-navy/75">apártala con {currency(o.min_deposit)}</span>
                </span>
              </button>
              {picked && (
                <div className="flex items-center justify-between gap-3 border-t border-orange/30 px-3 py-2">
                  <span className="text-sm font-semibold text-navy">
                    ¿Cuántas?
                    {o.max_per_buyer != null && <span className="ml-1.5 text-xs font-normal text-navy/75">Máximo {o.max_per_buyer} por persona</span>}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <button type="button" onClick={() => set(qty - 1)} disabled={!several && qty === 1} aria-label={`Quitar una de ${o.name}`} className={stepButton}>−</button>
                    <span key={qty} aria-live="polite" className="w-8 animate-qty-pop text-center text-lg font-semibold tabular-nums text-navy motion-reduce:animate-none">{qty}</span>
                    <button type="button" onClick={() => set(qty + 1)} disabled={qty >= max} aria-label={`Agregar una de ${o.name}`} className={stepButton}>+</button>
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
