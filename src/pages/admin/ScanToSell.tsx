import { useState } from "react";
import type { Record as AlbumRecord, BarcodeResult, RecordRepository } from "../../app/domain/album";
import { getEffectivePrice } from "../../app/domain/album";
import { currency } from "../../app/lib/format";
import { extractErrorMessage } from "../../app/lib/httpClient";
import { BarcodeScanner } from "../../components/BarcodeScanner";
import { Img } from "../../components/Img";
import { Spinner } from "../../components/Loader";
import { Modal } from "../../components/Modal";

type Props = {
  recordService: RecordRepository;
  onClose: () => void;
  onSell: (record: AlbumRecord) => void;
  /** Nothing matched and the role can add records: open the form with the code. */
  onAddNew?: (code: string) => void;
};

/**
 * Punto de venta → Escanear. One record with that code and stock goes straight
 * to the ticket; several (conditions) are picked from a list. A code we don't
 * have yet shows the records it probably is, and picking one saves the code on it.
 */
export function ScanToSell({ recordService, onClose, onSell, onAddNew }: Props) {
  const [result, setResult] = useState<BarcodeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const lookup = async (code: string) => {
    setLoading(true);
    setError("");
    try {
      const found = await recordService.findByBarcode(code);
      const sellable = found.records.filter((r) => r.stock > 0);
      if (sellable.length === 1) return onSell(sellable[0]);
      setResult(found);
    } catch (err) {
      setError(extractErrorMessage(err, "No pudimos buscar ese código."));
    } finally {
      setLoading(false);
    }
  };

  const pick = async (record: AlbumRecord) => {
    if (result && !result.records.length) {
      setLoading(true);
      // Next time this code finds it right away. Failing to save it doesn't stop the sale.
      await recordService.update(record.id, { barcode: result.code }).catch(() => {});
      setLoading(false);
    }
    onSell(record);
  };

  if (!result && !loading && !error) return <BarcodeScanner title="Escanear para vender" onClose={onClose} onCode={(code) => void lookup(code)} />;

  const guess = Boolean(result && !result.records.length);
  const options = result ? (guess ? result.suggestions : result.records) : [];
  return (
    <Modal open onClose={onClose} labelledBy="scan-result-title" variant="sheet">
      <h2 id="scan-result-title" className="font-display text-lg text-denim">
        {!result ? "Buscando el código" : options.length === 0 ? "No tenemos ese código" : guess ? "¿Es alguno de estos?" : "Elige cuál vendes"}
      </h2>
      {error ? <p role="alert" className="mt-2 text-sm text-coral">{error}</p> : null}
      {loading ? <p role="status" className="mt-3 flex items-center gap-2 text-sm text-navy/75"><Spinner /> Un momento…</p> : null}
      {result && !loading ? (
        <p className="mt-1 text-sm text-navy/75">
          {options.length === 0
            ? `Ningún disco tiene el código ${result.code}. Búscalo por nombre en la lista.`
            : guess
            ? `Es la primera vez que vemos el código ${result.code}. Al elegir uno se queda guardado en ese disco.`
            : "Hay más de una copia con este código, o ya no queda stock."}
        </p>
      ) : null}
      <ul className="mt-3 space-y-2">
        {options.map((record) => (
          <li key={record.id}>
            <button
              type="button"
              disabled={loading || record.stock <= 0}
              onClick={() => void pick(record)}
              className="flex w-full items-center gap-3 rounded-2xl border border-navy/10 bg-cream p-2.5 text-left transition hover:border-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange disabled:opacity-50"
            >
              {record.cover_image_url ? (
                <Img src={record.cover_image_url} thumbs={record.cover_thumbs} alt="" width={56} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
              ) : (
                <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-navy/5">🎵</span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-navy">{record.title}</span>
                <span className="block truncate text-xs text-navy/70">
                  {[record.artist?.name, record.category?.name, record.condition].filter(Boolean).join(" · ")}
                </span>
                <span className="block text-xs text-navy/70">{record.stock > 0 ? `${record.stock} en stock` : "Agotado"}</span>
              </span>
              <span className="shrink-0 text-sm font-bold tabular-nums text-denim">{currency(getEffectivePrice(record).effective)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => { setResult(null); setError(""); }} className="min-h-[46px] flex-1 rounded-pill bg-navy px-4 text-sm font-semibold text-cream transition hover:bg-denim">
          Escanear otro
        </button>
        {guess && result && onAddNew ? (
          <button type="button" onClick={() => onAddNew(result.code)} className="min-h-[46px] flex-1 rounded-pill border border-navy/20 bg-white px-4 text-sm font-semibold text-navy transition hover:border-orange">
            Agregarlo como nuevo
          </button>
        ) : null}
      </div>
    </Modal>
  );
}
