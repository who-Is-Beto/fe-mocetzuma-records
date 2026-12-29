import { useRef, useState, type ChangeEvent } from "react";
import type { RecordRepository } from "../../app/domain/album";
import { extractErrorMessage } from "../../app/lib/httpClient";
import { Img } from "../../components/Img";
import { Spinner } from "../../components/Loader";

type Props = {
  images: string[];
  /** The main photo (cards, cart); always first in the product's carousel. */
  cover: string;
  recordService: RecordRepository;
  /** Applied to the latest photos: uploads finish while others are edited. */
  onChange: (update: (photos: { images: string[]; cover: string }) => { images: string[]; cover: string }) => void;
};

const MAX_PHOTOS = 15;
const pickClass =
  "inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-orange";
// Not "image/*": with these, iPhones convert their HEIC photos to JPG on their own.
const ACCEPT = "image/jpeg,image/png,image/webp";

/** The product's photos, from Discogs or our own: take, upload, pick the main one, remove. */
export function RecordPhotos({ images, cover, recordService, onChange }: Props) {
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLUListElement>(null);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const room = MAX_PHOTOS - images.length;
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // the same file can be picked again
    if (!files.length) return;
    setError(files.length > room ? `Máximo ${MAX_PHOTOS} fotos por producto.` : "");
    // One at a time: phone photos are heavy and the order picked is kept.
    for (const [index, file] of files.slice(0, room).entries()) {
      setUploading(Math.min(files.length, room) - index);
      try {
        const url = await recordService.uploadPhoto(file);
        onChange((photos) => ({ images: [...photos.images, url], cover: photos.cover || url }));
      } catch (err) {
        setError(extractErrorMessage(err, `No se pudo subir «${file.name}». Intenta de nuevo.`));
      }
    }
    setUploading(0);
  };

  const makeMain = (url: string) =>
    onChange((photos) => ({ cover: url, images: [url, ...photos.images.filter((image) => image !== url)] }));

  const remove = (url: string) => {
    onChange((photos) => {
      const rest = photos.images.filter((image) => image !== url);
      return { images: rest, cover: photos.cover === url ? rest[0] ?? "" : photos.cover };
    });
    listRef.current?.focus();
  };

  return (
    <fieldset className="rounded-2xl border border-navy/10 bg-white/60 p-4 shadow-sm">
      <legend className="sr-only">Fotos</legend>
      <p className="text-sm font-semibold text-navy">Fotos {images.length > 0 && `(${images.length})`}</p>
      <p className="mt-0.5 text-xs text-navy/65">
        Las de Discogs llegan solas. También puedes tomar o subir las tuyas: se ven en el carrusel del producto.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <label className={`${pickClass} bg-navy text-cream hover:bg-denim ${uploading ? "pointer-events-none opacity-60" : ""}`}>
          <span aria-hidden="true">📷</span> Tomar foto
          <input type="file" accept={ACCEPT} capture="environment" onChange={(e) => void upload(e)} disabled={uploading > 0} className="sr-only" />
        </label>
        <label className={`${pickClass} border border-navy/15 bg-white text-navy hover:border-orange ${uploading ? "pointer-events-none opacity-60" : ""}`}>
          <span aria-hidden="true">🖼️</span> Subir fotos
          <input type="file" accept={ACCEPT} multiple onChange={(e) => void upload(e)} disabled={uploading > 0} className="sr-only" />
        </label>
        {uploading > 0 && (
          <p role="status" className="flex items-center gap-2 text-sm text-navy/75">
            <Spinner /> Subiendo {uploading === 1 ? "la foto" : `${uploading} fotos`}…
          </p>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-coral">{error}</p>}

      {images.length > 0 && (
        <ul ref={listRef} tabIndex={-1} className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-3 outline-none">
          {images.map((url, index) => {
            const main = url === cover;
            return (
              <li key={url} className={`relative overflow-hidden rounded-xl bg-white ring-1 ${main ? "ring-2 ring-orange" : "ring-navy/10"}`}>
                <Img src={url} alt={`Foto ${index + 1}`} width={128} className="aspect-square w-full object-cover" />
                <button
                  type="button"
                  onClick={() => remove(url)}
                  aria-label={`Quitar foto ${index + 1}`}
                  className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-charcoal/70 text-white transition hover:bg-coral"
                >
                  ×
                </button>
                <button
                  type="button"
                  onClick={() => makeMain(url)}
                  disabled={main}
                  aria-pressed={main}
                  className={`min-h-[40px] w-full px-1 text-xs font-semibold ${main ? "bg-orange text-charcoal" : "text-navy hover:bg-sun/40"}`}
                >
                  {main ? "Principal" : "Hacer principal"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </fieldset>
  );
}
