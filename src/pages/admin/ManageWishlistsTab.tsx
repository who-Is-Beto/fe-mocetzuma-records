import { useCallback, useMemo, useState } from "react";
import type { Record as AlbumRecord } from "../../app/domain/album";
import { getEffectivePrice } from "../../app/domain/album";
import type { AdminWishlists } from "../../app/domain/wishlist";
import { useServiceQuery } from "../../app/hooks";
import { currency, formatStoreDateTime } from "../../app/lib/format";
import { extractErrorMessage } from "../../app/lib/httpClient";
import { normName } from "../../app/lib/text";
import { useAuth } from "../../app/providers/AuthProvider";
import { createRecordService } from "../../app/services/recordService";
import { createWishlistService } from "../../app/services/wishlistService";
import { Button } from "../../components/Button";
import { Img } from "../../components/Img";
import { ListSkeleton } from "../../components/Skeleton";

const PERCENTS = [0, 5, 10, 15, 20, 25, 30, 40, 50];
type View = "records" | "people";
type Stock = "all" | "sold_out" | "in_stock";

function Row({ record, children }: { record: AlbumRecord; children?: React.ReactNode }) {
  return (
    <>
      {record.cover_image_url ? (
        <Img src={record.cover_image_url} thumbs={record.cover_thumbs} alt="" width={56} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
      ) : (
        <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-navy/5">🎵</span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-navy">{record.title}</p>
        <p className="truncate text-xs text-navy/70">
          {[record.artist?.name, record.category?.name, record.condition].filter(Boolean).join(" · ")}
        </p>
        {children}
      </div>
    </>
  );
}

function StockBadge({ stock }: { stock: number }) {
  return stock > 0 ? (
    <span className="text-xs text-navy/75">{stock} en stock</span>
  ) : (
    <span className="rounded-pill bg-coral/15 px-2 py-0.5 text-[11px] font-bold text-coral">Agotado</span>
  );
}

/** Set a record's discount right from the list. */
function Discount({ record, onApply }: { record: AlbumRecord; onApply: (record: AlbumRecord, percent: number) => Promise<void> }) {
  const current = getEffectivePrice(record).discount;
  const [percent, setPercent] = useState(current);
  const [saving, setSaving] = useState(false);
  const options = PERCENTS.includes(current) ? PERCENTS : [...PERCENTS, current].sort((a, b) => a - b);
  return (
    <span className="flex items-center gap-1.5">
      <select
        aria-label={`Descuento de ${record.title}`}
        value={percent}
        onChange={(e) => setPercent(Number(e.target.value))}
        className="min-h-[40px] rounded-xl border border-navy/15 bg-white px-2 text-sm text-navy outline-none focus:border-orange"
      >
        {options.map((p) => (
          <option key={p} value={p}>{p ? `-${p}%` : "Sin descuento"}</option>
        ))}
      </select>
      {percent !== current && (
        <Button
          tone="orange"
          className="min-h-[40px] px-3 text-xs"
          loading={saving}
          onClick={async () => {
            setSaving(true);
            await onApply(record, percent);
            setSaving(false);
          }}
        >
          Aplicar
        </Button>
      )}
    </span>
  );
}

/** Administración → Favoritos: what customers want most, and each customer's list. */
export function ManageWishlistsTab() {
  const { token, hasPerm } = useAuth();
  const canDiscount = hasPerm("apiApp.change_record");
  const service = useMemo(() => createWishlistService({ getToken: () => token ?? null }), [token]);
  const recordService = useMemo(() => createRecordService({ getToken: () => token ?? null }), [token]);
  const fetchAll = useCallback(() => service.all(), [service]);
  const { data, isError, refetch } = useServiceQuery<AdminWishlists>([service], fetchAll);
  const [view, setView] = useState<View>("records");
  const [stock, setStock] = useState<Stock>("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const byId = useMemo(() => new Map((data?.records ?? []).map((r) => [Number(r.id), r])), [data]);
  const q = normName(search);
  const matches = (record: AlbumRecord) => !q || normName(`${record.title} ${record.artist?.name ?? ""}`).includes(q);
  const records = (data?.records ?? []).filter(
    (r) => matches(r) && (stock === "all" || (stock === "sold_out") === r.stock <= 0)
  );
  const people = (data?.people ?? []).filter((p) => !q || normName(`${p.name} ${p.email}`).includes(q));

  const applyDiscount = async (record: AlbumRecord, percent: number) => {
    setError("");
    try {
      await recordService.discountRecords([Number(record.id)], percent);
      await refetch();
    } catch (err) {
      setError(extractErrorMessage(err, "No se pudo aplicar el descuento."));
    }
  };

  const tab = (active: boolean) =>
    `min-h-[44px] flex-1 rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/40 sm:flex-none ${
      active ? "bg-orange text-charcoal shadow-sm" : "text-navy/80 hover:bg-white/60"
    }`;

  return (
    <div>
      <h2 className="font-display text-xl text-denim sm:text-2xl">Favoritos</h2>
      <p className="mt-1 text-xs text-navy/70 sm:text-sm">
        Lo que tus clientes guardaron: úsalo para decidir ofertas y qué volver a traer.
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex gap-1 rounded-2xl border border-navy/10 bg-cream/60 p-1">
          <button type="button" aria-pressed={view === "records"} onClick={() => setView("records")} className={tab(view === "records")}>Más queridos</button>
          <button type="button" aria-pressed={view === "people"} onClick={() => setView("people")} className={tab(view === "people")}>Por cliente</button>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={view === "records" ? "Buscar disco" : "Buscar cliente"}
          placeholder={view === "records" ? "Buscar disco o artista…" : "Buscar cliente…"}
          className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-navy/15 bg-white px-4 text-base text-navy outline-none focus:border-orange focus:ring-2 focus:ring-orange/30 sm:text-sm"
        />
        {view === "records" && (
          <select
            aria-label="Filtrar por stock"
            value={stock}
            onChange={(e) => setStock(e.target.value as Stock)}
            className="min-h-[46px] rounded-xl border border-navy/15 bg-white px-3 text-sm font-semibold text-navy outline-none focus:border-orange"
          >
            <option value="all">Todos</option>
            <option value="sold_out">Agotados (volver a traer)</option>
            <option value="in_stock">En stock (ofertar)</option>
          </select>
        )}
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-4">
        {isError && !data ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            No se pudieron cargar los favoritos.
            <Button tone="outline" className="ml-3 px-3 py-1 text-xs" onClick={() => void refetch().catch(() => {})}>Reintentar</Button>
          </div>
        ) : !data ? (
          <ListSkeleton rows={5} />
        ) : view === "records" ? (
          records.length === 0 ? (
            <p className="py-10 text-center text-sm text-navy/70">No hay discos guardados con estos filtros.</p>
          ) : (
            <ul className="space-y-2">
              {records.map((record) => (
                <li key={record.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-navy/10 bg-white/70 p-3">
                  <Row record={record}>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-xs font-semibold text-navy">
                        <span aria-hidden="true">💛</span> {record.favorites_count} {record.favorites_count === 1 ? "persona" : "personas"}
                      </span>
                      <StockBadge stock={record.stock} />
                      <span className="text-xs font-semibold tabular-nums text-denim">{currency(getEffectivePrice(record).effective)}</span>
                    </p>
                  </Row>
                  {canDiscount && record.stock > 0 && (
                    <Discount key={`${record.id}-${record.discount_porcentage}`} record={record} onApply={applyDiscount} />
                  )}
                </li>
              ))}
            </ul>
          )
        ) : people.length === 0 ? (
          <p className="py-10 text-center text-sm text-navy/70">Nadie con ese nombre tiene favoritos.</p>
        ) : (
          <ul className="space-y-2">
            {people.map((person) => (
              <li key={person.id}>
                <details className="group rounded-2xl border border-navy/10 bg-white/70">
                  <summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-navy">{person.name}</span>
                      <span className="block truncate text-xs text-navy/70">{person.email}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-navy">
                      <span aria-hidden="true">💛</span> {person.items.length} {person.items.length === 1 ? "disco" : "discos"}
                    </span>
                    <span aria-hidden="true" className="text-navy/60 transition-transform group-open:rotate-90">›</span>
                  </summary>
                  <ul className="divide-y divide-navy/5 border-t border-navy/10 px-4">
                    {person.items.map((item) => {
                      const record = byId.get(item.record);
                      return record ? (
                        <li key={item.record} className="flex items-center gap-3 py-2.5">
                          <Row record={record}>
                            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <StockBadge stock={record.stock} />
                              <span className="text-xs text-navy/70">Guardado el {formatStoreDateTime(item.added_at)}</span>
                            </p>
                          </Row>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-denim">{currency(getEffectivePrice(record).effective)}</span>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
