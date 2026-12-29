import { useCallback, useState } from "react";
import type { RecordRepository, StaleRecord } from "../../app/domain/album";
import { useServiceQuery } from "../../app/hooks";
import { currency } from "../../app/lib/format";
import { extractErrorMessage } from "../../app/lib/httpClient";
import { Button } from "../../components/Button";
import { Img } from "../../components/Img";
import { ListSkeleton } from "../../components/Skeleton";

const DEFAULT_DAYS = 90;
const MAX_PERCENT = 90; // the server's cap too
const fieldClass =
  "min-h-[44px] rounded-xl border border-navy/15 bg-white px-3 text-base text-navy outline-none transition focus:border-orange focus:ring-2 focus:ring-orange/30 sm:text-sm";
const labelClass = "flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-navy/60";

/** Punto de venta → Sin vender: records too long on sale, to pick and discount. */
export function StaleRecordsPanel({ recordService }: { recordService: RecordRepository }) {
  const [daysText, setDaysText] = useState(String(DEFAULT_DAYS));
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [percentText, setPercentText] = useState("15");
  const [picked, setPicked] = useState<ReadonlySet<StaleRecord["id"]>>(new Set());
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const fetchStale = useCallback(() => recordService.getStale(days), [recordService, days]);
  const { data, isLoading, isError, refetch } = useServiceQuery<StaleRecord[]>([recordService, days], fetchStale);
  const records = data ?? [];
  const chosen = records.filter((r) => picked.has(r.id));
  const percent = Number(percentText);
  const validPercent = percentText !== "" && Number.isInteger(percent) && percent >= 0 && percent <= MAX_PERCENT;
  const priceWith = (r: StaleRecord, off: number) => Math.round(Number(r.price) * (100 - off)) / 100;
  const underCost = validPercent
    ? chosen.filter((r) => Number(r.cost_price) > 0 && priceWith(r, percent) < Number(r.cost_price)).length
    : 0;

  const applyDays = () => {
    const next = Math.max(1, Math.floor(Number(daysText)) || DEFAULT_DAYS);
    setDaysText(String(next));
    if (next === days) return;
    setDays(next);
    setPicked(new Set());
  };
  const toggle = (id: StaleRecord["id"]) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const apply = async () => {
    setSaving(true);
    setNote(null);
    try {
      const { updated } = await recordService.discountRecords(chosen.map((r) => r.id), percent);
      setNote({
        tone: "ok",
        text: percent
          ? `Listo: ${updated} ${updated === 1 ? "disco" : "discos"} con ${percent}% de descuento.`
          : `Listo: ${updated} ${updated === 1 ? "disco" : "discos"} sin descuento.`
      });
      setPicked(new Set());
      await refetch().catch(() => {});
    } catch (err) {
      setNote({ tone: "error", text: extractErrorMessage(err, "No se pudo aplicar el descuento.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 space-y-3">
      <form
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-navy/10 bg-cream/80 p-4 shadow-card"
        onSubmit={(e) => {
          e.preventDefault();
          applyDays();
        }}
      >
        <label className={labelClass}>
          Días a la venta
          <input
            type="number"
            min={1}
            inputMode="numeric"
            value={daysText}
            onChange={(e) => setDaysText(e.target.value)}
            onBlur={applyDays}
            className={`${fieldClass} w-28`}
          />
        </label>
        <label className={labelClass}>
          Descuento %
          <input
            type="number"
            min={0}
            max={MAX_PERCENT}
            inputMode="numeric"
            value={percentText}
            onChange={(e) => setPercentText(e.target.value)}
            aria-invalid={!validPercent}
            className={`${fieldClass} w-28`}
          />
        </label>
        <Button
          tone="orange"
          className="min-h-[44px] px-5 text-sm"
          loading={saving}
          disabled={chosen.length === 0 || !validPercent || saving}
          onClick={() => void apply()}
        >
          {chosen.length === 0 ? "Elige discos" : `Aplicar a ${chosen.length}`}
        </Button>
        <p className="w-full text-xs text-navy/60">
          Cambia el descuento de los discos elegidos (0% lo quita, máximo {MAX_PERCENT}%). Nada baja de precio sin que tú lo apliques.
        </p>
        {underCost > 0 && (
          <p role="status" className="w-full rounded-xl border border-coral/40 bg-coral/10 px-3 py-2 text-xs text-navy">
            ⚠️ Con {percent}%, {underCost} {underCost === 1 ? "disco queda" : "discos quedan"} por debajo de su costo.
          </p>
        )}
      </form>

      {note && (
        <p
          role={note.tone === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-2 text-sm ${
            note.tone === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-800"
          }`}
        >
          {note.text}
        </p>
      )}

      {isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudo cargar la lista.
          <Button tone="outline" className="ml-3 px-3 py-1 text-xs" onClick={() => void refetch().catch(() => {})}>
            Reintentar
          </Button>
        </div>
      ) : isLoading && !data ? (
        <ListSkeleton rows={5} />
      ) : records.length === 0 ? (
        <p className="py-10 text-center text-sm text-navy/60">🎉 Ningún disco lleva {days} días o más sin venderse.</p>
      ) : (
        <>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 px-3 text-sm font-semibold text-navy">
            <input
              type="checkbox"
              className="h-5 w-5 accent-orange"
              checked={chosen.length === records.length}
              onChange={() => setPicked(chosen.length === records.length ? new Set() : new Set(records.map((r) => r.id)))}
            />
            Elegir todos ({records.length})
          </label>
          <ul className={`space-y-2 transition-opacity ${isLoading ? "opacity-50" : ""}`}>
            {records.map((r) => (
              <li key={r.id}>
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition ${
                    picked.has(r.id) ? "border-orange bg-orange/10" : "border-navy/10 bg-white/70 hover:border-orange/40"
                  }`}
                >
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-orange" checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                  {r.cover_image_url ? (
                    <Img src={r.cover_image_url} thumbs={r.cover_thumbs} alt="" width={48} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-navy/5">🎵</span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-navy">{r.title}</span>
                    <span className="block truncate text-xs text-navy/65">
                      {[r.artist, r.category, r.condition].filter(Boolean).join(" · ")}
                    </span>
                    <span className="block truncate text-xs text-navy/65">
                      {r.owners.length ? r.owners.map((o) => o.owner_name).join(", ") : "Sin dueño"} · {r.stock} en stock
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular-nums text-denim">{r.days} días</span>
                    <span className="block text-xs tabular-nums text-navy">
                      {currency(priceWith(r, r.discount_porcentage))}
                      {r.discount_porcentage > 0 && <span className="ml-1 font-bold text-coral">-{r.discount_porcentage}%</span>}
                    </span>
                    {picked.has(r.id) && validPercent && percent !== r.discount_porcentage && (
                      <span className="block text-xs font-semibold tabular-nums text-green-800">→ {currency(priceWith(r, percent))}</span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
