import { useCallback, useState } from "react";
import type { Owner, OwnerRecordsSummary, RecordRepository } from "../../app/domain/album";
import { useServiceQuery } from "../../app/hooks";
import { extractErrorMessage } from "../../app/lib/httpClient";
import { normName } from "../../app/lib/text";
import { ConfirmDialog } from "../../components/ConfirmDialog";

type Props = {
  owner: Owner;
  recordService: RecordRepository;
  onClose: () => void;
  onDeleted: (summary: OwnerRecordsSummary) => void;
};

const discs = (n: number) => `${n} ${n === 1 ? "disco" : "discos"}`;

/** Deletes every record of an owner: says exactly what goes, and asks to type their name. */
export function DeleteOwnerRecordsDialog({ owner, recordService, onClose, onDeleted }: Props) {
  const fetchSummary = useCallback(() => recordService.previewOwnerDelete(owner.id), [recordService, owner.id]);
  const { data: summary, isError } = useServiceQuery([recordService, owner.id], fetchSummary);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = summary ? summary.deleted + summary.shared : 0;

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      onDeleted(await recordService.deleteOwnerRecords(owner.id));
    } catch (err) {
      setError(extractErrorMessage(err, "No se pudieron eliminar los discos."));
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      title={`¿Eliminar todos los discos de ${owner.name}?`}
      confirmLabel={summary?.deleted ? `Eliminar ${discs(summary.deleted)}` : "Quitar sus copias"}
      busyLabel="Eliminando…"
      busy={busy}
      confirmDisabled={total === 0 || normName(typed) !== normName(owner.name)}
      error={error ?? (isError ? "No se pudo revisar qué discos tiene. Cierra e intenta de nuevo." : null)}
      onConfirm={() => void confirm()}
      onCancel={onClose}
      message={
        !summary ? (
          <p>{isError ? "" : "Revisando sus discos…"}</p>
        ) : total === 0 ? (
          <p>No tiene discos registrados.</p>
        ) : (
          <div className="space-y-3">
            <ul className="list-disc space-y-1 pl-5">
              {summary.deleted > 0 && (
                <li>
                  <strong className="text-navy">{discs(summary.deleted)}</strong> {summary.deleted === 1 ? "se elimina" : "se eliminan"} para siempre, con sus reseñas.
                </li>
              )}
              {summary.shared > 0 && (
                <li>
                  <strong className="text-navy">{discs(summary.shared)}</strong> con más dueños {summary.shared === 1 ? "se queda" : "se quedan"}: solo
                  se quitan las copias de {owner.name}.
                </li>
              )}
              <li>Las ventas y pedidos pasados conservan su historial.</li>
            </ul>
            <label className="block font-semibold text-navy">
              Escribe «{owner.name}» para confirmar
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-navy/15 bg-white px-3 text-base font-normal outline-none transition focus:border-orange focus:ring-2 focus:ring-orange/30 sm:text-sm"
              />
            </label>
          </div>
        )
      }
    />
  );
}
