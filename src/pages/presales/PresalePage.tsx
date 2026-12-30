import { useCallback, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import type { Presale, PresaleOption } from "../../app/domain/presales";
import { useServiceQuery } from "../../app/hooks";
import { useSeo } from "../../app/hooks/useSeo";
import { currency } from "../../app/lib/format";
import { HttpError } from "../../app/lib/httpClient";
import { removePresale, setPresaleLines, usePresaleBag } from "../../app/lib/presaleBag";
import { useLeftCheckout } from "../../app/lib/presaleCheckout";
import { useAuth } from "../../app/providers/AuthProvider";
import { createPresaleService } from "../../app/services/presaleService";
import { Img } from "../../components/Img";
import { RelatedPicks } from "../../components/FreshPicks";
import { LostPanel } from "../../components/LostPanel";
import { Skeleton } from "../../components/Skeleton";
import { StatusPanel } from "../../components/StatusPanel";
import { primaryCta, secondaryCta } from "../../components/cta";
import {
  closingLabel,
  copiesSummary,
  daysUntil,
  piecesLabel,
  shortDate
} from "../../components/presales/presaleText";
import { SubscribeBox } from "../../components/presales/SubscribeBox";
import { ReserveForm } from "./ReserveForm";
import { AddToOrder } from "./AddToOrder";
import { VersionPicker } from "./VersionPicker";
import { maxFor } from "./versionLimits";

const barButton =
  "group inline-flex min-h-[44px] items-center gap-2 rounded-pill border border-navy/15 bg-white/70 px-4 text-sm font-semibold text-navy transition hover:-translate-y-0.5 hover:border-orange hover:text-orange active:translate-y-0 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange";

/** /preventas/:slug — one presale: the record, its versions and the reservation. */
export function PresalePage() {
  const { slug = "" } = useParams();
  const { token } = useAuth();
  const service = useMemo(() => createPresaleService({ getToken: () => token ?? null }), [token]);
  const fetchPresale = useCallback(() => service.get(slug), [service, slug]);
  const { data: presale, isLoading, error, refetch } = useServiceQuery<Presale>([service, slug], fetchPresale);
  // Back from Stripe without paying: their copies are free again and the page shows it.
  const [returns, setReturns] = useState(false);
  const leftCheckout = useLeftCheckout(Boolean(token), service.release, () => {
    setReturns((n) => !n);
    refetch().catch(() => undefined);
  });
  // Copies per version id; null until the buyer picks one (until then, picks saved in the bag).
  const [picked, setPicked] = useState<Record<number, number> | null>(null);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const bag = usePresaleBag();

  useSeo({
    title: presale ? `Preventa: ${presale.title} — ${presale.artist}` : "Preventa",
    description: presale
      ? `Aparta ${presale.title} de ${presale.artist} desde ${currency(
          Math.min(...presale.options.map((o) => Number(o.min_deposit)))
        )}. Preventa en Moctezuma Records.`
      : undefined,
    image: presale?.cover ?? undefined
  });

  if (isLoading && !presale) return <PresaleSkeleton />;
  if (error instanceof HttpError && error.status === 404) {
    return (
      <LostPanel
        eyebrow="Preventa"
        title="Esta preventa ya no está"
        text="Puede que ya cerró o que el enlace cambió. Mira las que siguen abiertas en el inicio."
        actions={
          <>
            <Link to="/" className={primaryCta}>Ver preventas abiertas</Link>
            <Link to="/catalogo" className={secondaryCta}>Ver catálogo</Link>
          </>
        }
      />
    );
  }
  if (error || !presale) {
    return (
      <StatusPanel
        icon="📡"
        title="No pudimos cargar la preventa"
        text="Revisa tu conexión e intenta de nuevo."
        actions={
          <button type="button" onClick={() => refetch().catch(() => undefined)} className={primaryCta}>
            Reintentar
          </button>
        }
      />
    );
  }

  const options = presale.options.filter((o) => o.is_active);
  const here = { slug: presale.slug, title: presale.title, artist: presale.artist, cover: presale.cover };
  // Other presales already in the bag go in the same order; this one's saved picks come back.
  const others = bag.filter((l) => l.presale.slug !== presale.slug);
  const saved = Object.fromEntries(bag.filter((l) => l.presale.slug === presale.slug).map((l) => [l.option.id, l.quantity]));
  // One version: it's already theirs to buy, one copy. Several: the buyer chooses.
  const only = options.length === 1 && maxFor(options[0]) > 0 ? { [options[0].id]: 1 } : {};
  const quantities = picked ?? (Object.keys(saved).length ? saved : only);
  const lines = options
    .filter((o) => (quantities[o.id] ?? 0) > 0)
    .map((o) => ({ option: o, quantity: quantities[o.id], presale: here }));
  const addAnother = () => {
    setPresaleLines(here, lines);
    navigate("/#preventas");
  };
  // Pay it in the cart with records from the store: one order, one payment.
  const toCart = () => {
    setPresaleLines(here, lines);
    navigate("/carrito");
  };
  const toStore = () => {
    setPresaleLines(here, lines);
    navigate("/catalogo");
  };
  // Stats and photo follow a picked version; with none picked, the presale's own cover.
  const option: PresaleOption | null = lines.find((l) => l.option.id === focusId)?.option ?? lines[0]?.option ?? null;
  const { left } = copiesSummary(presale);
  // What the page prices while nothing is picked: the cheapest version they can still get.
  const buyable = options.filter((o) => o.copies_left > 0);
  const cheapest = [...(buyable.length ? buyable : options)].sort((a, b) => Number(a.price) - Number(b.price))[0];
  const samePrice = options.every((o) => o.price === options[0].price);
  const closed = daysUntil(presale.purchase_deadline) < 0 || presale.status !== "published";
  const soldOut = left <= 0;
  const image = option?.image ?? presale.cover;
  // The version described under the cover: the one on screen, or the only one there is.
  const shownVersion = option ?? (options.length === 1 ? options[0] : null);

  // Opened from a shared link there's no history to go back to: land on the home page.
  const goBack = () => (location.key === "default" ? navigate("/") : navigate(-1));
  const share = async () => {
    const url = `${window.location.origin}/preventas/${presale.slug}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: `${presale.title} — ${presale.artist}`, text: `Preventa de ${presale.title} en Moctezuma Records`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Closing the share sheet is not an error.
    }
  };

  return (
    <div className="space-y-16 sm:space-y-20">
      <div className="space-y-5 sm:space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={goBack} className={barButton}>
            <span aria-hidden="true" className="transition group-hover:-translate-x-0.5">←</span> Regresar
          </button>
          <button type="button" onClick={() => void share()} className={barButton} aria-live="polite">
            {copied ? (
              "Enlace copiado"
            ) : (
              <>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />
                </svg>
                Compartir
              </>
            )}
          </button>
        </div>
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Cover: sticks beside the form on desktop, swaps with the version */}
          <div className="lg:col-span-6">
            <div className="lg:sticky lg:top-28">
              {/* Smaller on phones, so the price is on the first screen */}
              <div className="relative mx-auto aspect-square max-w-[15rem] overflow-hidden rounded-[26px] bg-sand shadow-panel ring-1 ring-navy/10 sm:max-w-[24rem] lg:max-w-none">
                {image ? (
                  <Img
                    key={image}
                    src={image}
                    alt={`${presale.title} — ${presale.artist}${option ? ` (${option.name})` : ""}`}
                    width={640}
                    sizes="(min-width: 1024px) 46vw, 92vw"
                    priority
                    className="cover-in h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-7xl" aria-hidden="true">💿</div>
                )}
                <span className="absolute left-4 top-4 rounded-pill bg-navy px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-cream">
                  Preventa
                </span>
              </div>
              {(presale.description || shownVersion?.description) && (
                <AboutRecord text={presale.description} version={shownVersion} />
              )}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-orange">{presale.artist}</p>
            <h1 className="mt-2 font-display text-[1.9rem] leading-[1.1] text-denim sm:text-4xl lg:text-[2.6rem]">
              {presale.title}
            </h1>

            {/* The price before anything else, then when it arrives and closes */}
            {cheapest && (
              <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                {!option && !samePrice && <span className="text-sm font-semibold text-navy/75">Desde</span>}
                <span className="text-4xl font-bold tabular-nums leading-none text-navy">{currency((option ?? cheapest).price)}</span>
                {!closed && !soldOut && (
                  <span className="rounded-pill bg-sun px-3 py-1 text-sm font-semibold text-navy">
                    Apártalo hoy con {currency((option ?? cheapest).min_deposit)}
                  </span>
                )}
              </p>
            )}
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-navy">
              <li>
                <span aria-hidden="true">📦</span> Llega: <strong className="font-semibold">{presale.estimated_arrival || "por confirmar"}</strong>
              </li>
              <li className={daysUntil(presale.purchase_deadline) <= 3 ? "font-semibold text-coral" : ""}>
                <span aria-hidden="true">⏳</span> {closingLabel(presale.purchase_deadline)}
                {daysUntil(presale.purchase_deadline) >= 0 && daysUntil(presale.purchase_deadline) <= 14 ? ` (${shortDate(presale.purchase_deadline)})` : ""}
              </li>
            </ul>

            {leftCheckout && (
              <p role="status" className="mt-5 rounded-2xl border border-orange/40 bg-sun/30 px-4 py-3 text-sm text-navy">
                <strong className="font-semibold">No se hizo ningún cargo.</strong> Tu selección sigue aquí por si quieres intentarlo otra vez.
              </p>
            )}

            {!closed && !soldOut && (
              <div id="presale-versions" className="mt-7 scroll-mt-6">
                <VersionPicker
                  options={options}
                  quantities={quantities}
                  fallbackImage={presale.cover}
                  onChange={(o, quantity) => setPicked({ ...quantities, [o.id]: quantity })}
                  onFocus={(o) => setFocusId(o.id)}
                />
              </div>
            )}

            <div className="mt-8">
              {closed || soldOut ? (
                <div className="rounded-[22px] border border-navy/10 bg-white/70 p-6">
                  <p className="font-semibold text-denim">{closed ? "Esta preventa ya cerró" : "Se apartaron todas las copias"}</p>
                  <p className="mt-1 text-sm text-navy/70">Te avisamos de la próxima preventa por correo.</p>
                  <div className="mt-4">
                    <SubscribeBox variant="compact" />
                  </div>
                </div>
              ) : (
                <>
                  {others.length > 0 && <BagSummary lines={others} />}
                  <ReserveForm
                    presale={presale}
                    example={cheapest}
                    lines={[...lines, ...others]}
                    onSave={() => setPresaleLines(here, lines)}
                    returned={returns}
                    extras={
                      <AddToOrder slug={presale.slug} onAnotherPresale={addAnother} onPayWithCart={toCart} onBrowseStore={toStore} />
                    }
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <section aria-labelledby="presale-how" className="rounded-[22px] bg-white/70 p-5 ring-1 ring-navy/10 sm:p-7">
        <h2 id="presale-how" className="font-display text-xl text-denim">Preguntas rápidas</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-5 text-sm leading-relaxed text-navy/80 md:grid-cols-3">
          <div>
            <dt className="font-semibold text-navy">¿Dónde pago lo que falta?</dt>
            <dd className="mt-1">En línea desde Mis órdenes, de poco en poco si quieres, o en la tienda con efectivo, tarjeta o transferencia.</dd>
          </div>
          <div>
            <dt className="font-semibold text-navy">¿Y si no termino de pagar?</dt>
            <dd className="mt-1">
              Después de los 120 días pierdes tu apartado.{" "}
              <Link to="/terminos-y-condiciones#preventas" className="font-semibold text-navy underline underline-offset-2 hover:text-orange">
                Lee las condiciones
              </Link>
              .
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-navy">¿Cómo lo recojo?</dt>
            <dd className="mt-1">Con el código que te damos al apartar. Si pides envío, te lo mandamos cuando llegue y esté pagado.</dd>
          </div>
        </dl>
      </section>

      <RelatedPicks key={presale.slug} search={presale.artist} title="Mientras llega, otros discos para ti" />
    </div>
  );
}

/**
 * The presale description under the cover: an accordion on phones (the versions
 * stay close to the top), the text itself on desktop, cut with "Leer más" when long.
 */
function AboutRecord({ text, version }: { text: string; version: PresaleOption | null }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 320;
  const versionNote = version?.description ? (
    <div key={version.id} className="cover-in mt-3 rounded-2xl bg-sun/30 px-4 py-3 ring-1 ring-sun/60">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy/70">
        {version.name} · {piecesLabel(version.items_inside)}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-navy">{version.description}</p>
    </div>
  ) : null;
  return (
    <section className="mt-4 rounded-[22px] bg-white/70 ring-1 ring-navy/10 lg:mt-5 lg:bg-transparent lg:ring-0">
      {text && <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left font-semibold text-denim focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange lg:hidden"
      >
        Sobre este disco
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>}
      <h2 className="hidden text-[11px] font-semibold uppercase tracking-[0.16em] text-navy/60 lg:block">Sobre este disco</h2>
      {text && <p
        className={`whitespace-pre-line px-4 pb-4 text-[15px] leading-relaxed text-navy/80 lg:mt-2 lg:px-0 lg:pb-0 ${
          open ? "" : "hidden lg:block"
        } ${!open && long ? "lg:max-h-[9.75rem] lg:overflow-hidden lg:[mask-image:linear-gradient(to_bottom,black_60%,transparent)]" : ""}`}
      >
        {text}
      </p>}
      {long && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-1 hidden min-h-[44px] text-sm font-semibold text-denim underline decoration-orange/60 underline-offset-4 hover:text-orange lg:inline"
        >
          {open ? "Leer menos" : "Leer más"}
        </button>
      )}
      {/* The version's own note is short: always visible, also with the accordion closed. */}
      {versionNote && <div className={`px-4 pb-4 lg:px-0 lg:pb-0 ${text ? "" : "pt-1"}`}>{versionNote}</div>}
    </section>
  );
}

/** Versions from other presales already in this order (one box, one payment). */
function BagSummary({ lines }: { lines: ReturnType<typeof usePresaleBag> }) {
  const presales = [...new Map(lines.map((l) => [l.presale.slug, l.presale])).values()];
  return (
    <section aria-label="También en tu pedido" className="mb-5 rounded-[22px] bg-white/70 p-4 ring-1 ring-navy/10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-orange">También en tu pedido</p>
      <ul className="mt-2 divide-y divide-navy/10">
        {presales.map((p) => (
          <li key={p.slug} className="flex items-center gap-3 py-2.5">
            <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-sand">
              {p.cover ? <Img src={p.cover} alt="" width={44} className="h-full w-full object-cover" /> : null}
            </span>
            <Link to={`/preventas/${p.slug}`} className="min-w-0 flex-1 hover:text-orange">
              <span className="block truncate text-sm font-semibold text-navy">{p.title}</span>
              <span className="block truncate text-xs text-navy/70">
                {lines
                  .filter((l) => l.presale.slug === p.slug)
                  .map((l) => `${l.option.name} ×${l.quantity}`)
                  .join(", ")}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => removePresale(p.slug)}
              className="min-h-[44px] shrink-0 px-2 text-xs font-semibold text-coral hover:underline"
              aria-label={`Quitar ${p.title} del pedido`}
            >
              Quitar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PresaleSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12" aria-busy="true" aria-label="Cargando preventa">
      <Skeleton className="aspect-square w-full rounded-[26px] lg:col-span-6" />
      <div className="space-y-4 lg:col-span-6">
        <Skeleton className="h-3 w-1/4" />
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

export default PresalePage;
