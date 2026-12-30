import { useEffect, useRef, useState } from "react";

/**
 * Leaving Stripe without paying. The tab remembers it went to pay a presale
 * (sessionStorage: only this tab, so another one still paying isn't touched);
 * coming back — Stripe's link, the browser's Back or a restored page — asks the
 * server to free the copies it was holding.
 */
const KEY = "moctezuma-presale-checkout";

/** Stripe's "back" link: they surely didn't pay. */
const saidNo = () => new URLSearchParams(window.location.search).get("pago") === "cancelado";

const wentToPay = () => {
  try {
    if (sessionStorage.getItem(KEY)) return true;
  } catch {
    // storage blocked: Stripe's own link still says it
  }
  return saidNo();
};

export function rememberCheckout() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // storage blocked: the hold lapses on its own if they use the browser's Back
  }
}

export function forgetCheckout() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing stored
  }
  const url = new URL(window.location.href);
  if (url.searchParams.has("pago")) {
    url.searchParams.delete("pago");
    window.history.replaceState(window.history.state, "", url);
  }
}

/**
 * Runs `release` when this page is reached by leaving Stripe, then `onBack`
 * (refresh the copies, turn the pay button back on). True only when it's certain
 * nothing was charged: Stripe's back link, or the server closed the payment.
 */
export function useLeftCheckout(enabled: boolean, release: () => Promise<{ released: number }>, onBack: () => void): boolean {
  const [left, setLeft] = useState(false);
  const latest = useRef({ release, onBack });
  useEffect(() => {
    latest.current = { release, onBack };
  });
  useEffect(() => {
    if (!enabled) return;
    const check = () => {
      if (!wentToPay()) return;
      const cancelled = saidNo();
      forgetCheckout();
      if (cancelled) setLeft(true);
      latest.current
        .release()
        .then(({ released }) => released > 0 && setLeft(true))
        .catch(() => undefined) // the hold lapses on its own
        .then(() => latest.current.onBack());
    };
    check();
    // Back can bring the page as it was left, without loading it again.
    const onShow = (event: PageTransitionEvent) => event.persisted && check();
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [enabled]);
  return left;
}
