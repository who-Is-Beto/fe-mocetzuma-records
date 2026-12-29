import { useId, useState } from "react";
import type { DiscogsReleaseDetail, DiscogsSearchResult } from "../../app/services/discogsService";
import { ImageZoom } from "../../components/ImageZoom";
import { Img } from "../../components/Img";
import { Spinner } from "../../components/Loader";
import { Skeleton } from "../../components/Skeleton";

type Props = {
  title: string;
  artist: string;
  search: (query: string) => Promise<DiscogsSearchResult[]>;
  /** null when Discogs can't be reached. */
  getDetail: (discogsId: number) => Promise<DiscogsReleaseDetail | null>;
  /** Puts the code in the form; nothing is saved until the record is. */
  onPick: (code: string) => void;
};

/** One code and the first edition that carries it. */
type Found = { release: DiscogsSearchResult; editions: number };

const MAX_CODES = 8;
const smallButton =
  "inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-pill px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange sm:flex-none";

/** For a record without a barcode: the codes Discogs has for that title, to compare and pick one. */
export function BarcodeFromDiscogs({ title, artist, search, getDetail, onPick }: Props) {
  const [state, setState] = useState<"idle" | "searching" | "done">("idle");
  const [found, setFound] = useState<Found[]>([]);

  const look = async () => {
    setState("searching");
    const codes = new Map<string, Found>();
    for (const release of await search(`${artist} ${title}`.trim())) {
      if (!release.barcode) continue;
      const seen = codes.get(release.barcode);
      if (seen) seen.editions += 1;
      else codes.set(release.barcode, { release, editions: 1 });
    }
    setFound([...codes.values()].slice(0, MAX_CODES));
    setState("done");
  };

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => void look()}
        disabled={state === "searching"}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-navy/15 bg-white px-4 text-sm font-semibold text-navy transition hover:border-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-60 sm:w-auto"
      >
        {state === "searching" ? <Spinner /> : <span aria-hidden="true">🔎</span>}
        {state === "searching" ? "Buscando en Discogs…" : "Buscar su código en Discogs"}
      </button>
      <div aria-live="polite">
        {state === "done" && (
          <p className="mt-2 text-xs text-navy/75">
            {found.length
              ? "Cada edición tiene su código. Compara los detalles con tu disco y elige el que coincida."
              : "Discogs no tiene el código de este disco. Escanéalo o escríbelo."}
          </p>
        )}
      </div>
      {state === "done" && found.length > 0 && (
        <ul className="mt-2 space-y-2">
          {found.map(({ release, editions }) => (
            <Edition key={release.barcode} release={release} editions={editions} getDetail={getDetail} onPick={onPick} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Edition({ release, editions, getDetail, onPick }: Found & Pick<Props, "getDetail" | "onPick">) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<DiscogsReleaseDetail | "loading" | "error" | null>(null);

  const load = async () => {
    setDetail("loading");
    setDetail((await getDetail(release.discogs_id)) ?? "error");
  };
  const toggle = () => {
    setOpen(!open);
    if (!open && (detail === null || detail === "error")) void load();
  };

  return (
    <li className={`min-w-0 rounded-2xl border bg-white p-3 transition ${open ? "border-orange/60 shadow-card" : "border-navy/10"}`}>
      <div className="flex gap-3">
        {release.cover_image ? (
          <Img src={release.cover_image} alt="" width={64} className="h-16 w-16 shrink-0 rounded-lg object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-navy/5 text-xl">🎵</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold tabular-nums tracking-wide text-navy">{release.barcode}</p>
          <p className="break-words text-sm leading-snug text-navy/85">{release.title}</p>
          <p className="mt-0.5 break-words text-xs leading-relaxed text-navy/70">
            {[release.format, release.year, release.country].filter(Boolean).join(" · ")}
          </p>
          {editions > 1 && (
            <p className="text-xs text-navy/70">
              {editions} ediciones comparten este código
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => onPick(release.barcode)} className={`${smallButton} bg-navy text-cream hover:bg-denim`}>
          Usar código
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={panelId}
          className={`${smallButton} border border-navy/15 text-navy hover:border-orange`}
        >
          {open ? "Ocultar" : "Ver detalles"}
          <span aria-hidden="true" className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`}>⌄</span>
        </button>
      </div>
      <div id={panelId} hidden={!open}>
        {detail === "loading" ? (
          <div role="status" aria-label="Cargando detalles" className="mt-3 flex gap-2">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-24 rounded-lg" />)}
          </div>
        ) : detail === "error" ? (
          <p role="alert" className="mt-3 text-sm text-coral">
            No pudimos traer los detalles.{" "}
            <button type="button" onClick={() => void load()} className="min-h-[44px] font-semibold underline underline-offset-4">Reintentar</button>
          </p>
        ) : detail ? (
          <Details release={release} detail={detail} />
        ) : null}
      </div>
    </li>
  );
}

/** What tells one edition from another: its photos (the back cover shows the code), label, catalog number, songs. */
function Details({ release, detail }: { release: DiscogsSearchResult; detail: DiscogsReleaseDetail }) {
  const [zoomed, setZoomed] = useState<number | null>(null);
  const images = detail.images ?? [];
  const tracks = detail.tracklist ?? [];
  const facts = [
    ["Sello", detail.labels?.length ? [...new Set(detail.labels)].join(", ") : release.label],
    ["Núm. de catálogo", release.catno],
    ["País", detail.country || release.country],
    ["Año", String(detail.year || release.year || "")],
    ["Formato", release.format]
  ].filter(([, value]) => value);

  return (
    <div className="page-enter mt-3 space-y-4 border-t border-navy/10 pt-3">
      {images.length > 0 && (
        <div>
          <p className="text-xs text-navy/75">Toca una foto para ampliarla. En la contraportada suele verse el código.</p>
          <ul className="mt-2 flex gap-2 overflow-x-auto pb-2">
            {images.map((url, index) => (
              <li key={url} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setZoomed(index)}
                  aria-label={`Ampliar foto ${index + 1} de ${images.length}`}
                  className="block cursor-zoom-in overflow-hidden rounded-lg ring-1 ring-navy/10 transition hover:ring-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
                >
                  <Img src={url} alt="" width={96} className="h-24 w-24 object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-navy/70">{label}</dt>
            <dd className="break-words font-semibold text-navy">{value}</dd>
          </div>
        ))}
      </dl>
      {tracks.length > 0 && (
        <details>
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-denim">
            Ver canciones ({tracks.length})
          </summary>
          <ul className="max-h-56 space-y-1 overflow-y-auto text-sm text-navy/85">
            {tracks.map((track, index) => <li key={index} className="break-words">{track}</li>)}
          </ul>
        </details>
      )}
      {release.uri && (
        <a
          href={`https://www.discogs.com${release.uri}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-denim underline decoration-orange/60 underline-offset-4 hover:text-orange"
        >
          Ver en Discogs<span className="sr-only"> (se abre en otra pestaña)</span>
          <span aria-hidden="true" className="ml-1">↗</span>
        </a>
      )}
      {zoomed !== null && <ImageZoom images={images} title={release.title} index={zoomed} onClose={() => setZoomed(null)} />}
    </div>
  );
}
