import { useId, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { canUseOptionalStorage } from "../../app/lib/consent";
import { currency } from "../../app/lib/format";
import { Img } from "../Img";
import { Modal } from "../Modal";
import { SubscribeBox } from "./SubscribeBox";
import { closingLabel, copiesLabel, copiesSummary, daysUntil, minDeposit } from "./presaleText";
import { usePublishedPresales } from "./usePublishedPresales";

// Which presales this visitor already opened the panel on (OPTIONAL_LOCAL_KEYS in lib/consent).
const SEEN_KEY = "moctezuma-presales-seen";

const readSeen = (): number[] => {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
};

/**
 * Preventas bell: a badge counts the open presales the visitor hasn't seen,
 * and it opens a panel with all of them and the sign-up for alerts.
 * "navbar" sits with the desktop icons; "floating" is the phone one.
 */
export function PresaleBell({ variant }: { variant: "navbar" | "floating" }) {
  const { pathname } = useLocation();
  const { presales, isLoading } = usePublishedPresales();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(readSeen);
  // "Nueva" tags of the panel that's open: opening it is what marks them seen.
  const [fresh, setFresh] = useState<number[]>([]);
  const titleId = useId();

  const active = presales.filter((p) => p.is_open);
  const unseen = active.filter((p) => !seen.includes(p.id));
  const floating = variant === "floating";
  // On phones it only shows up when there's something to say, and never over the tools or the checkout.
  if (floating && (isLoading || active.length === 0 || /^\/(admin|carrito|preventas)/.test(pathname))) return null;

  const openPanel = () => {
    const ids = active.map((p) => p.id);
    setFresh(unseen.map((p) => p.id));
    setSeen(ids);
    setOpen(true);
    if (!canUseOptionalStorage()) return;
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
    } catch {
      // storage blocked: they count as new again next visit
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openPanel}
        aria-haspopup="dialog"
        aria-label={unseen.length ? `Preventas: ${unseen.length} ${unseen.length === 1 ? "nueva" : "nuevas"}` : "Preventas"}
        title="Preventas"
        className={`relative flex shrink-0 items-center justify-center rounded-full border transition duration-300 hover:-translate-y-0.5 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange ${
          floating
            ? "h-12 w-12 border-orange/50 bg-navy text-xl shadow-panel"
            : "h-11 w-11 border-navy/10 bg-white/70 text-lg shadow-sm hover:border-orange/50"
        }`}
      >
        <span key={unseen.length} aria-hidden="true" className={unseen.length ? "bell-ring" : ""}>🔔</span>
        {unseen.length > 0 && (
          <span
            aria-hidden="true"
            className="bump absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold text-white shadow"
          >
            {unseen.length}
          </span>
        )}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId} variant="sheet">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-display text-xl text-denim">Preventas</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
            className="flex h-11 w-11 items-center justify-center rounded-full text-xl text-navy/70 transition hover:bg-navy/5"
          >
            ×
          </button>
        </div>
        {active.length === 0 ? (
          <p className="mt-2 text-sm text-navy/75">Ahora no hay preventas abiertas.</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {active.map((presale) => {
              const { left, total } = copiesSummary(presale);
              const taken = total ? Math.round(((total - left) / total) * 100) : 0;
              const soon = daysUntil(presale.purchase_deadline) <= 3;
              return (
                <li key={presale.id}>
                  <Link
                    to={`/preventas/${presale.slug}`}
                    onClick={() => setOpen(false)}
                    className="flex gap-3 rounded-2xl border border-navy/10 bg-cream p-3 transition hover:-translate-y-0.5 hover:border-orange/50 hover:shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange"
                  >
                    {presale.cover ? (
                      <Img src={presale.cover} alt="" width={72} className="h-[72px] w-[72px] shrink-0 rounded-xl object-cover" />
                    ) : (
                      <span aria-hidden="true" className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-xl bg-navy/5 text-2xl">📀</span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0 truncate text-sm font-semibold text-navy">{presale.title}</span>
                        {fresh.includes(presale.id) && (
                          <span className="shrink-0 rounded-pill bg-coral px-2 py-0.5 text-[10px] font-bold text-white">Nueva</span>
                        )}
                      </span>
                      <span className="block truncate text-xs text-navy/70">{presale.artist}</span>
                      <span className={`mt-1 block text-xs ${soon ? "font-bold text-coral" : "text-navy/75"}`}>
                        {closingLabel(presale.purchase_deadline)} · desde {currency(minDeposit(presale))}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-navy/10">
                          <span className="grow-x block h-full rounded-full bg-orange" style={{ width: `${taken}%` }} />
                        </span>
                        <span className="shrink-0 text-[11px] text-navy/75">{copiesLabel(left, total)}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-5 border-t border-navy/10 pt-4">
          <SubscribeBox variant="compact" />
        </div>
      </Modal>
    </>
  );
}
