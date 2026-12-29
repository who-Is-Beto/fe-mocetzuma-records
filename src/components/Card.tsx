import { useRef, useState, type JSX } from "react";
import { Link, useLocation, useNavigate, useViewTransitionState } from "react-router-dom";
import type { Record } from "../app/domain/album";
import { conditionInfo, getEffectivePrice } from "../app/domain/album";
import { useAuth } from "../app/providers/AuthProvider";
import { createCartService } from "../app/services/cartService";
import { extractErrorMessage } from "../app/lib/httpClient";
import { Toast } from "./Toast";
import { Spinner } from "./Loader";
import { currency } from "../app/lib/format";
import { getCartCode, persistCartCode } from "../app/lib/cartStorage";
import { flyToCart } from "../app/lib/flyToCart";
import { imageSrc } from "../app/lib/image";
import { Img } from "./Img";
import { HeartButton } from "./HeartButton";

type CardProps = {
  record: Record;
  /**
   * Above-the-fold cards should load their cover eagerly with high priority:
   * lazy-loading them delays the LCP image. Set for the first grid row only.
   */
  priority?: boolean;
};

const ctaClass =
  "relative z-10 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-pill px-3 text-sm font-semibold transition duration-300 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

/**
 * A product in the catalog: sleeve with its disc peeking out on hover, price,
 * what's true and useful to decide (last copy, how many people saved it) and
 * one full-width action. The title's link covers the card; buttons sit above it.
 */
export function Card({ record, priority = false }: CardProps): JSX.Element {
  const { token, isAuthenticated, emailVerified } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const detailPath = `/records/${record.slug ?? record.id}`;
  // The cover grows into the detail page's (and back) while that navigation runs.
  const morphing = useViewTransitionState(detailPath);
  const coverRef = useRef<HTMLDivElement>(null);
  // Same record in several conditions: one card, the buyer picks the copy in the detail page.
  const copies = record.copies ?? [];
  const hasCopies = copies.length > 1;
  const stock = hasCopies ? copies.reduce((sum, c) => sum + c.stock, 0) : record.stock;
  const soldOut = stock <= 0;
  const copyPrices = (copies.some((c) => c.stock > 0) ? copies.filter((c) => c.stock > 0) : copies).map(
    (c) => getEffectivePrice(c).effective
  );
  const fromPrice = hasCopies && new Set(copyPrices).size > 1 ? Math.min(...copyPrices) : null;
  const { original, effective, discount, hasDiscount } = getEffectivePrice(record);
  const favorites = record.favorites_count ?? 0;
  const artist = record.artist?.name;
  const [status, setStatus] = useState<"idle" | "adding" | "added">("idle");
  const [error, setError] = useState<string | null>(null);

  // Authenticated but unverified: catalog browsing stays open, purchasing is locked.
  // `null` (legacy session before email_verified existed) counts as unverified.
  const requiresVerification = isAuthenticated && emailVerified !== true;

  const addToCart = async () => {
    if (!isAuthenticated || !token) {
      navigate("/login", { state: { from: location } });
      return;
    }
    const cartService = createCartService({ getToken: () => token });
    setStatus("adding");
    try {
      // Without a code the server uses the buyer's latest cart (or opens one).
      const cart = await cartService.addItem(record.id, getCartCode() ?? undefined);
      persistCartCode(cart.cart_code);
      setStatus("added");
      flyToCart(coverRef.current, record.cover_thumbs?.["320"] ?? (record.cover_image_url && imageSrc(record.cover_image_url)));
    } catch (err) {
      setStatus("idle");
      setError(extractErrorMessage(err, "No se pudo agregar al carrito."));
    }
  };

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[20px] bg-cream shadow-card ring-1 ring-navy/10 transition duration-300 ease-out focus-within:ring-orange/60 hover:-translate-y-1 hover:shadow-panel motion-reduce:hover:translate-y-0 sm:rounded-[24px]">
      <div className="relative bg-gradient-to-br from-denim/15 via-sand to-sun/40 p-2.5 sm:p-4">
        {/* The disc slides out of its sleeve on hover (only what has an artist is a record) */}
        {artist ? (
          <span
            aria-hidden="true"
            className="card-disc absolute inset-y-[9%] right-[7%] aspect-square rounded-full opacity-0 shadow-card transition duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-[3%] group-hover:rotate-[60deg] group-hover:opacity-100"
            style={{
              background:
                "radial-gradient(circle, #f3e6c9 0 3%, #f4903c 4% 17%, #1b1f2a 18%), repeating-radial-gradient(circle, rgba(255,255,255,0.07) 0 1px, transparent 2px 4px)",
              backgroundBlendMode: "screen"
            }}
          />
        ) : null}
        <div
          ref={coverRef}
          style={morphing ? { viewTransitionName: "record-cover" } : undefined}
          className={`relative aspect-square overflow-hidden rounded-xl bg-sand ${artist ? "card-sleeve" : ""} shadow-[0_14px_28px_-14px_rgba(15,63,103,0.6)] ring-1 ring-black/10 transition duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:rounded-2xl ${
            artist ? "[@media(hover:hover)]:group-hover:-translate-x-[7%]" : ""
          }`}
        >
          {record.cover_image_url ? (
            <Img
              src={record.cover_image_url}
              thumbs={record.cover_thumbs}
              alt=""
              width={384}
              sizes="(min-width: 1280px) 300px, 46vw"
              priority={priority}
              className={`h-full w-full object-cover ${soldOut ? "opacity-60 grayscale" : ""}`}
            />
          ) : (
            <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-4xl">🎵</span>
          )}
          {/* Format and condition, on the sleeve like a store sticker */}
          <span className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-pill bg-cream/95 px-2.5 py-1 text-[11px] font-bold text-navy shadow-sm">
            {[record.category?.name, hasCopies ? `${copies.length} condiciones` : record.condition].filter(Boolean).join(" · ")}
          </span>
        </div>
        {hasDiscount && !soldOut ? (
          <span className="absolute left-1.5 top-1.5 rounded-pill bg-coral px-2.5 py-1 text-sm font-bold text-white shadow-card sm:left-2.5 sm:top-2.5">
            -{discount}%
          </span>
        ) : null}
        <HeartButton recordId={record.id} title={record.title} className="absolute right-1.5 top-1.5 z-10 sm:right-2.5 sm:top-2.5" />
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-xs font-semibold text-navy/70">{artist ?? record.category?.name}</p>
        <h2 className="mt-0.5 line-clamp-2 break-words font-display text-sm leading-snug text-denim sm:text-base">
          <Link
            to={detailPath}
            // The detail page opens with what the card already knows, then loads the rest.
            state={{ record }}
            viewTransition
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            {record.title}
          </Link>
        </h2>

        {hasCopies ? (
          <ul className="mt-2 hidden flex-wrap gap-1.5 sm:flex">
            {copies.map((copy) => {
              const info = conditionInfo(copy.condition);
              const gone = copy.stock <= 0;
              const price = currency(getEffectivePrice(copy).effective);
              return (
                <li key={copy.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`${detailPath}?copia=${copy.id}`)}
                    title={info ? `${info.label}: ${info.hint}` : copy.condition}
                    aria-label={`${info?.label ?? copy.condition}, ${price}${gone ? ", agotado" : ""}`}
                    className={`relative z-10 inline-flex min-h-[28px] items-center gap-1.5 rounded-pill border px-2.5 text-[11px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange ${
                      gone ? "border-navy/10 bg-white/50 text-navy/50" : "border-navy/15 bg-white text-navy hover:border-orange"
                    }`}
                  >
                    <span className={gone ? "line-through" : "text-denim"}>{copy.condition}</span>
                    <span className="tabular-nums">{price}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {/* Facts only: the real stock and the real number of people who saved it */}
        <p className="mt-2 flex min-h-[1.25rem] flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
          {soldOut ? (
            <span className="text-navy/70">Agotado</span>
          ) : stock === 1 ? (
            <span className="flex items-center gap-1.5 text-coral">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-coral" /> Última copia
            </span>
          ) : null}
          {favorites > 1 ? (
            <span className="text-navy/80">
              <span aria-hidden="true">💛</span> {favorites} lo quieren
            </span>
          ) : null}
        </p>

        <div className="mt-auto pt-2">
          <p className="flex flex-wrap items-baseline gap-x-2 leading-tight">
            {fromPrice !== null ? <span className="text-xs font-semibold text-navy/70">Desde</span> : null}
            <span className="text-lg font-bold tabular-nums text-navy sm:text-2xl">{currency(fromPrice ?? effective)}</span>
            {hasDiscount && fromPrice === null ? <s className="text-xs tabular-nums text-navy/60 sm:text-sm">{currency(original)}</s> : null}
          </p>

          <div className="mt-2.5">
            {soldOut ? (
              // Sold out isn't a dead end: ask the store to find another copy.
              <Link
                to={`/encargar?${new URLSearchParams({ ...(artist ? { artist } : {}), title: record.title })}`}
                className={`${ctaClass} border border-navy/20 bg-white text-navy hover:border-orange`}
              >
                Encargarlo
              </Link>
            ) : hasCopies ? (
              <Link to={detailPath} state={{ record }} className={`${ctaClass} bg-orange text-charcoal hover:bg-amber`}>
                <span>Elegir<span className="hidden sm:inline"> condición</span></span>
              </Link>
            ) : requiresVerification ? (
              <Link to="/perfil" className={`${ctaClass} border border-navy/20 bg-white text-navy hover:border-orange`}>
                Verifica tu correo
              </Link>
            ) : status === "added" ? (
              <Link to="/carrito" className={`${ctaClass} success-pop bg-navy text-cream hover:bg-denim`}>
                <span aria-hidden="true">✓</span> Ver carrito
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void addToCart()}
                disabled={status === "adding"}
                aria-label={`Agregar ${record.title} al carrito`}
                className={`${ctaClass} bg-orange text-charcoal shadow-[0_8px_18px_-8px_rgba(244,144,60,0.9)] hover:bg-amber disabled:opacity-70`}
              >
                {status === "adding" ? (
                  <Spinner />
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-[18px] w-[18px]">
                    <path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.2L20.5 8H6M9.5 20.5h.01M17 20.5h.01" />
                  </svg>
                )}
                {status === "adding" ? "Agregando…" : <span>Agregar<span className="hidden sm:inline"> al carrito</span></span>}
              </button>
            )}
          </div>
          <span role="status" className="sr-only">{status === "added" ? `${record.title} está en tu carrito` : ""}</span>
        </div>
      </div>

      {error ? <Toast message={error} tone="error" onClose={() => setError(null)} /> : null}
    </article>
  );
}

export default Card;
