import { useMemo } from "react";
import type { Presale } from "../../app/domain/presales";
import { useServiceQuery } from "../../app/hooks";
import { createPresaleService } from "../../app/services/presaleService";
import { visiblePresales } from "./presaleText";

/** Banner, bell and lists ask on the same page load: one request serves them all. */
const SHARE_MS = 60_000;
let shared: { at: number; request: Promise<Presale[]> } | null = null;

export function fetchPresalesOnce(): Promise<Presale[]> {
  if (!shared || Date.now() - shared.at > SHARE_MS) {
    const request = createPresaleService().list();
    shared = { at: Date.now(), request };
    // A failure isn't kept: the next one to ask tries again.
    request.catch(() => (shared = null));
  }
  // A failed list is an empty one: the rest of the page still works.
  return shared.request.catch(() => []);
}

/**
 * The presales the public lists show (home carousel, /preventas), in display
 * order. A failed request is an empty list: the rest of the page still works.
 */
export function usePublishedPresales() {
  const { data, isLoading } = useServiceQuery<Presale[]>([], fetchPresalesOnce);
  const presales = useMemo(() => visiblePresales(data ?? []), [data]);
  return { presales, isLoading };
}
