import { Link } from "react-router-dom";
import { conditionInfo, getEffectivePrice, type Record as AlbumRecord } from "../../app/domain/album";
import { currency } from "../../app/lib/format";
import { Img } from "../../components/Img";

/** What the visitor is about to ask for is already in the store: send them to it. */
export function AvailableNow({ records }: { records: AlbumRecord[] }) {
  return (
    <section
      aria-label="Disponible en la tienda"
      className="success-pop rounded-2xl border border-green-600/25 bg-green-50/80 p-4"
    >
      <p role="status" className="font-display text-base text-denim">¡Este lo tenemos!</p>
      <p className="mt-1 text-sm text-navy/75">Está disponible en la tienda, no hace falta encargarlo.</p>
      <ul className="mt-3 space-y-2">
        {records.map((record) => (
          <li key={record.id}>
            <Link
              to={`/records/${record.slug}`}
              className="group flex flex-wrap items-center gap-3 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-navy/10 transition hover:-translate-y-0.5 hover:shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
            >
              {record.cover_image_url ? (
                <Img src={record.cover_image_url} thumbs={record.cover_thumbs} alt="" width={64} className="h-16 w-16 shrink-0 rounded-lg object-cover" />
              ) : (
                <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-navy/5 text-2xl">🎵</span>
              )}
              <span className="min-w-[8rem] flex-1">
                <span className="block text-sm font-semibold text-navy">{record.title}</span>
                <span className="block text-xs text-navy/65">
                  {[record.artist?.name, record.category?.name, conditionInfo(record.condition)?.label].filter(Boolean).join(" · ")}
                </span>
                <span className="mt-0.5 block text-sm font-semibold text-denim">{currency(getEffectivePrice(record).effective)}</span>
              </span>
              <span className="flex min-h-[44px] w-full items-center justify-center rounded-pill bg-orange px-5 text-sm font-semibold text-charcoal transition group-hover:bg-amber min-[480px]:w-auto">
                Ver disco
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
