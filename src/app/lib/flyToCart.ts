/**
 * A little record flies from `from` (the cover just added) to the cart icon
 * (the visible [data-cart-target]), which then bumps. Decoration only: does
 * nothing with reduced motion or when there's no cart icon on screen.
 */
export function flyToCart(from: Element | null | undefined, cover?: string | null) {
  if (!from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = Array.from(document.querySelectorAll<HTMLElement>("[data-cart-target]")).find((el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.top < window.innerHeight && box.bottom > 0;
  });
  if (!target) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const size = 72;
  const disc = document.createElement("div");
  disc.setAttribute("aria-hidden", "true");
  disc.className = "fly-disc";
  if (cover) disc.style.backgroundImage = `url(${JSON.stringify(cover)})`;
  disc.style.left = `${a.left + a.width / 2 - size / 2}px`;
  disc.style.top = `${a.top + a.height / 2 - size / 2}px`;
  document.body.appendChild(disc);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const flight = disc.animate(
    [
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(0.9) rotate(260deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.2) rotate(620deg)`, opacity: 0.5 }
    ],
    { duration: 700, easing: "cubic-bezier(0.5, 0, 0.3, 1)" }
  );
  // Also when it's cancelled, so no disc is ever left on screen.
  void flight.finished
    .then(() => target.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], 350))
    .catch(() => {})
    .finally(() => disc.remove());
}
