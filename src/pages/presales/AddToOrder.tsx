import { useEffect, useMemo, useState } from "react";
import { getCartCode } from "../../app/lib/cartStorage";
import { useAuth } from "../../app/providers/AuthProvider";
import { createCartService } from "../../app/services/cartService";
import { usePublishedPresales } from "../../components/presales/usePublishedPresales";

type Props = {
  slug: string;
  onAnotherPresale: () => void;
  onPayWithCart: () => void;
  onBrowseStore: () => void;
};

const choice =
  "group flex min-h-[76px] w-full items-center gap-3 rounded-2xl border border-navy/15 bg-white p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-orange hover:shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange motion-reduce:hover:translate-y-0";

/** Before paying: put more in the same order, for one payment (and one shipping when it all goes together). */
export function AddToOrder({ slug, onAnotherPresale, onPayWithCart, onBrowseStore }: Props) {
  const { token, emailVerified } = useAuth();
  const { presales } = usePublishedPresales();
  const others = presales.filter((p) => p.is_open && p.slug !== slug);
  const cartService = useMemo(() => createCartService({ getToken: () => token ?? null }), [token]);
  const [inCart, setInCart] = useState(0);

  useEffect(() => {
    const code = getCartCode();
    if (!token || !emailVerified || !code) return;
    let alive = true;
    cartService
      .getCart(code)
      .then((cart) => alive && setInCart(cart.cart_items.reduce((n, item) => n + item.quantity, 0)))
      .catch(() => undefined); // the option to browse the store shows instead
    return () => {
      alive = false;
    };
  }, [cartService, token, emailVerified]);

  const row = (icon: string, title: string, text: string, onClick: () => void) => (
    <li key={title}>
      <button type="button" onClick={onClick} className={choice}>
        <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sun/60 text-2xl">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-navy">{title}</span>
          <span className="block text-xs leading-relaxed text-navy/75">{text}</span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-lg text-orange transition-transform duration-200 group-hover:translate-x-0.5">→</span>
      </button>
    </li>
  );

  return (
    <section aria-labelledby="add-to-order" className="rounded-[22px] border-2 border-dashed border-orange/50 bg-sun/15 p-4">
      <h3 id="add-to-order" className="font-display text-base text-denim">¿Quieres llevar algo más?</h3>
      <p className="mt-0.5 text-sm text-navy/75">Súmalo ahora y paga todo una sola vez. Tu selección se queda guardada.</p>
      <ul className="mt-3 space-y-2">
        {inCart > 0
          ? row("🛒", `Pagar junto con mi carrito`, `Ya tienes ${inCart} ${inCart === 1 ? "disco" : "discos"} esperando ahí.`, onPayWithCart)
          : row("💿", "Sumar discos de la tienda", "De los que ya tenemos, listos para llevar.", onBrowseStore)}
        {others.length > 0 &&
          row(
            "📀",
            "Agregar otra preventa",
            others.length === 1 ? `También está abierta ${others[0].title}.` : `Hay ${others.length} más abiertas: ${others[0].title}, ${others[1].title}${others.length > 2 ? "…" : "."}`,
            onAnotherPresale
          )}
      </ul>
    </section>
  );
}
