import { useCallback } from "react";
import { Button } from "../../../components/Button";
import { extractErrorMessage } from "../../../app/lib/httpClient";
import { useServiceQuery } from "../../../app/hooks/useServiceQuery";
import type { createSalesService } from "../../../app/services/salesService";
import { PAYMENT_METHOD_LABELS, salePlace, type OnlineSale, type PresaleSale, type Sale } from "../../../app/domain/sales";
import { DELIVERY_LABELS, ORDER_STATUSES, type OrderStatus } from "../../../app/domain/orders";
import { currency, formatStoreDateTime } from "../../../app/lib/format";
import { Img } from "../../../components/Img";

type Props = {
  salesService: ReturnType<typeof createSalesService>;
  dateFrom: string;
  dateTo: string;
  /** "" = every owner. */
  ownerId: string;
};

const PAYMENT_BADGE: { [method in Sale["payment_method"]]: string } = {
  cash: "bg-green-100 text-green-700",
  card: "bg-denim/10 text-denim",
  transfer: "bg-sun/50 text-navy",
  "": "bg-navy/5 text-navy/50"
};

/** Ventas → Registro: one card per ticket. */
export function SalesHistory({ salesService, dateFrom, dateTo, ownerId }: Props) {
  // Stable fetcher: useServiceQuery refetches whenever the fetcher identity changes.
  const fetchSales = useCallback(
    () =>
      salesService.list({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        owner: ownerId || undefined
      }),
    [salesService, dateFrom, dateTo, ownerId]
  );
  const report = useServiceQuery([salesService], fetchSales);

  const sales = report.data?.results ?? [];
  const presales = report.data?.presales ?? [];
  const orders = report.data?.orders ?? [];
  const salesCount = sales.length + presales.length + orders.filter((o) => o.counted).length;
  // One list, newest first: point-of-sale tickets, paid presales and online orders.
  const entries = [
    ...sales.map((sale) => ({ at: sale.created_at, sale, presale: null, order: null })),
    ...presales.map((presale) => ({ at: presale.paid_at, sale: null, presale, order: null })),
    ...orders.map((order) => ({ at: order.created_at, sale: null, presale: null, order }))
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)); // offsets differ (UTC vs store time): compare instants
  const totals = report.data?.totals;
  const error = report.isError
    ? extractErrorMessage(report.error, "No se pudieron cargar las ventas.")
    : null;
  const ownerSuffix = ownerId ? " del dueño" : "";

  return (
    <>
      {/* ── Error ── */}
      {error && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <Button
            tone="outline"
            className="ml-3 px-3 py-1 text-xs"
            onClick={() => void report.refetch().catch(() => {})}
          >
            Reintentar
          </Button>
        </div>
      )}

      {/* ── Loading ── */}
      {report.isLoading && (
        <div className="mt-8 flex justify-center">
          <p className="text-sm text-navy/50 animate-pulse">Cargando…</p>
        </div>
      )}

      {/* ── Empty state ── */}
      {report.isSuccess && entries.length === 0 && (
        <div className="mt-12 text-center">
          <p className="text-lg text-navy/40">🧾</p>
          <p className="mt-2 text-sm text-navy/50">No hay ventas con estos filtros.</p>
        </div>
      )}

      {report.isSuccess && entries.length > 0 && totals && (
        <>
          {/* ── Totals ── */}
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Ventas", value: String(salesCount) },
              { label: `Subtotal${ownerSuffix}`, value: currency(totals.subtotal) },
              { label: `Comisiones${ownerSuffix}`, value: currency(totals.commission) },
              { label: `Total neto${ownerSuffix}`, value: currency(totals.net), strong: true },
              { label: `Costo${ownerSuffix}`, value: currency(totals.cost) },
              {
                label: `${Number(totals.profit) < 0 ? "Pérdida" : "Ganancia"}${ownerSuffix}`,
                value: currency(totals.profit),
                strong: true,
                negative: Number(totals.profit) < 0
              }
            ].map((tile) => (
              <div
                key={tile.label}
                className="rounded-2xl border border-navy/10 bg-cream/80 px-4 py-3 shadow-card backdrop-blur"
              >
                <dt className="text-[11px] uppercase tracking-[0.16em] text-orange">{tile.label}</dt>
                <dd
                  className={`mt-1 font-semibold tabular-nums ${tile.strong ? "text-lg" : ""} ${
                    tile.negative ? "text-coral" : tile.strong ? "text-denim" : "text-navy"
                  }`}
                >
                  {tile.value}
                </dd>
              </div>
            ))}
          </dl>
          {totals.units_without_cost > 0 && (
            <p role="status" className="mt-2 rounded-xl border border-orange/40 bg-sun/30 px-4 py-2.5 text-xs text-navy">
              ⚠️ {totals.units_without_cost}{" "}
              {totals.units_without_cost === 1 ? "disco vendido no tenía" : "discos vendidos no tenían"} precio de
              costo registrado: cuentan como ganancia completa. Registra el costo en cada disco para que las
              próximas ventas lo guarden.
            </p>
          )}

          {/* ── Tickets ── */}
          <ul className="mt-4 space-y-3">
            {entries.map(({ sale, presale, order }) =>
              order ? (
                <OrderCard key={`order-${order.id}`} order={order} ownerId={ownerId} />
              ) : presale ? (
                <PresaleCard key={presale.code} presale={presale} ownerId={ownerId} />
              ) : sale ? (
              <li
                key={`sale-${sale.id}`}
                className="rounded-2xl border border-navy/10 bg-cream/80 p-4 shadow-card backdrop-blur sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-orange">Venta #{sale.id}</p>
                    <p className="mt-0.5 text-sm text-navy/60">{formatStoreDateTime(sale.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <span
                      title="Lugar de venta"
                      className={`max-w-[16rem] truncate rounded-full border border-navy/15 bg-white/70 px-2.5 py-0.5 text-[11px] font-semibold ${
                        sale.channel ? "text-navy" : "text-navy/50"
                      }`}
                    >
                      {salePlace(sale)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PAYMENT_BADGE[sale.payment_method]}`}
                    >
                      {PAYMENT_METHOD_LABELS[sale.payment_method]}
                    </span>
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white/60">
                  {sale.items.map((item) => (
                    <LineRow key={item.id} item={item} dimmed={Boolean(ownerId) && String(item.owner?.id ?? "") !== ownerId} />
                  ))}
                </ul>

                <dl className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm">
                  <div className="flex gap-2">
                    <dt className="text-navy/60">Subtotal</dt>
                    <dd className="text-navy">{currency(sale.subtotal)}</dd>
                  </div>
                  {Number(sale.commission_amount) > 0 && (
                    <div className="flex gap-2">
                      <dt className="text-navy/60">Comisión ({Number(sale.commission_rate)}%)</dt>
                      <dd className="text-coral">−{currency(sale.commission_amount)}</dd>
                    </div>
                  )}
                  <div className="flex gap-2 font-semibold">
                    <dt className="text-navy">Total final</dt>
                    <dd className="text-denim">{currency(sale.final_sale_price)}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-navy/60">Costo</dt>
                    <dd className="text-navy">−{currency(sale.cost)}</dd>
                  </div>
                  <div className="flex gap-2 font-semibold">
                    <dt className="text-navy">{Number(sale.profit) < 0 ? "Pérdida" : "Ganancia"}</dt>
                    <dd className={Number(sale.profit) < 0 ? "text-coral" : "text-green-800"}>
                      {currency(sale.profit)}
                    </dd>
                  </div>
                </dl>
              </li>
              ) : null
            )}
          </ul>
        </>
      )}
    </>
  );
}

type Line = Pick<Sale["items"][number], "title" | "artist" | "cover_image_url" | "owner" | "quantity" | "price" | "cost_price" | "profit"> & {
  email_sent?: boolean;
};

/** One sold line: cover, title, owner, money and its profit. */
function LineRow({ item, dimmed, sold = true }: { item: Line; dimmed: boolean; /** False: a pending or canceled order, no profit to show. */ sold?: boolean }) {
  return (
    <li className={`flex items-center gap-3 px-3 py-2.5 ${dimmed ? "opacity-40" : ""}`}>
      {item.cover_image_url ? (
        <Img src={item.cover_image_url} alt="" width={48} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
      ) : (
        <span aria-hidden="true" className="h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-denim/10 via-cream to-sand/80" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-navy">{item.title || "(disco eliminado)"}</p>
        <p className="truncate text-xs text-navy/50">
          {[item.artist, item.owner ? `Dueño: ${item.owner.name}` : "Sin dueño"].filter(Boolean).join(" · ")}
          {item.owner &&
            item.email_sent !== undefined &&
            (item.email_sent ? (
              <span className="ml-1 font-bold text-green-700" title="Correo enviado" aria-label="Correo enviado">✓</span>
            ) : (
              <span className="ml-1 font-bold text-coral" title="El correo no se pudo enviar" aria-label="Correo no enviado">✗</span>
            ))}
        </p>
      </div>
      <div className="shrink-0 text-right text-sm">
        <p className="font-medium text-navy">{currency(Number(item.price) * item.quantity)}</p>
        <p className="text-xs text-navy/50">
          {item.quantity} × {currency(item.price)}
        </p>
        {/* Line profit; "sin costo" says it's the full net because no cost was saved */}
        {!sold ? null : Number(item.cost_price) > 0 ? (
          <p
            className={`text-xs font-semibold ${Number(item.profit) < 0 ? "text-coral" : "text-green-800"}`}
            title={`Costo: ${item.quantity} × ${currency(item.cost_price)}`}
          >
            {Number(item.profit) < 0 ? "Pérdida" : "Ganancia"} {currency(item.profit)}
          </p>
        ) : (
          <p className="text-[11px] text-navy/40">Sin costo registrado</p>
        )}
      </div>
    </li>
  );
}

/** A paid presale order: counted on the day it got fully paid. */
function PresaleCard({ presale, ownerId }: { presale: PresaleSale; ownerId: string }) {
  return (
    <li className="rounded-2xl border border-navy/10 bg-cream/80 p-4 shadow-card backdrop-blur sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-orange">Preventa {presale.code}</p>
          <p className="mt-0.5 text-sm text-navy/60">
            {formatStoreDateTime(presale.paid_at)} · {presale.buyer}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <span className="rounded-full bg-chart-4 px-2.5 py-0.5 text-[11px] font-semibold text-white">Preventa</span>
          <span className="rounded-full bg-navy/5 px-2.5 py-0.5 text-[11px] font-semibold text-navy">{presale.method_label}</span>
        </div>
      </div>
      <ul className="mt-3 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white/60">
        {presale.items.map((item) => (
          <LineRow key={item.id} item={item} dimmed={Boolean(ownerId) && String(item.owner?.id ?? "") !== ownerId} />
        ))}
      </ul>
      <SaleTotals row={presale} />
    </li>
  );
}

/** Money of a presale or online order (its commission is an estimate). */
function SaleTotals({ row }: { row: PresaleSale | OnlineSale }) {
  const loss = Number(row.profit) < 0;
  return (
    <dl className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm">
      <div className="flex gap-2">
        <dt className="text-navy/60">Subtotal</dt>
        <dd className="text-navy">{currency(row.subtotal)}</dd>
      </div>
      {Number(row.commission) > 0 && (
        <div className="flex gap-2">
          <dt className="text-navy/60">Comisión (tarjeta / Stripe)</dt>
          <dd className="text-coral">−{currency(row.commission)}</dd>
        </div>
      )}
      <div className="flex gap-2 font-semibold">
        <dt className="text-navy">Total final</dt>
        <dd className="text-denim">{currency(row.final_sale_price)}</dd>
      </div>
      <div className="flex gap-2">
        <dt className="text-navy/60">Costo</dt>
        <dd className="text-navy">−{currency(row.cost)}</dd>
      </div>
      <div className="flex gap-2 font-semibold">
        <dt className="text-navy">{loss ? "Pérdida" : "Ganancia"}</dt>
        <dd className={loss ? "text-coral" : "text-green-800"}>{currency(row.profit)}</dd>
      </div>
    </dl>
  );
}

const STATUS_BADGE: { [status in OrderStatus]: string } = {
  pending: "bg-navy/5 text-navy/60",
  paid: "bg-green-100 text-green-700",
  shipped: "bg-denim/10 text-denim",
  delivered: "bg-sun/50 text-navy",
  canceled: "bg-coral/15 text-coral"
};

/** An online order, for reference only: its status and guide are updated in Pedidos. */
function OrderCard({ order, ownerId }: { order: OnlineSale; ownerId: string }) {
  return (
    <li className={`rounded-2xl border border-navy/10 bg-cream/80 p-4 shadow-card backdrop-blur sm:p-5 ${order.counted ? "" : "opacity-70"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.16em] text-orange">Pedido #{order.id}</p>
          <p className="mt-0.5 text-sm text-navy/60 [overflow-wrap:anywhere]">
            {formatStoreDateTime(order.created_at)} · {order.user_email}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <span className="rounded-full border border-navy/15 bg-white/70 px-2.5 py-0.5 text-[11px] font-semibold text-navy">
            En línea · {DELIVERY_LABELS[order.shipped_to] ?? "Sin registrar"}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[order.status]}`}>
            {ORDER_STATUSES.find((s) => s.value === order.status)?.label ?? order.status}
          </span>
        </div>
      </div>
      {order.items.length > 0 && (
        <ul className="mt-3 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white/60">
          {order.items.map((item) => (
            <LineRow key={item.id} item={item} sold={order.counted} dimmed={Boolean(ownerId) && String(item.owner?.id ?? "") !== ownerId} />
          ))}
        </ul>
      )}
      {order.counted ? (
        <>
          <SaleTotals row={order} />
          {Number(order.shipping) > 0 && (
            <p className="mt-1 text-right text-xs text-navy/60">Más {currency(order.shipping)} de envío, que no cuenta como venta.</p>
          )}
        </>
      ) : (
        <p className="mt-3 text-right text-xs text-navy/60">No cuenta en los totales.</p>
      )}
    </li>
  );
}
