import Lenis from "lenis"

/** True when someone has asked their phone or computer for less movement. */
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches

/** Makes a mouse wheel scroll smoothly. Phones already do that by themselves. */
export const lenis = calm ? null : new Lenis({ lerp: 0.1, autoRaf: true })

// a key press should move the page at once, not after the last smooth scroll has ended
if (lenis)
  addEventListener(
    "keydown",
    () => lenis.isScrolling === "smooth" && lenis.scrollTo(scrollY, { immediate: true, force: true }),
    { capture: true },
  )

const slowFastSlow = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

export function scrollToHeight(top: number) {
  const duration = Math.min(2.6, 1 + Math.abs(top - scrollY) / 9000)
  if (lenis) lenis.scrollTo(top, { duration, easing: slowFastSlow })
  else scrollTo({ top })
}

/** Goes to the part of the page with this id, and leaves room for the menu. */
export function go(id: string) {
  const part = document.getElementById(id)
  if (part) scrollToHeight(id === "top" ? 0 : part.getBoundingClientRect().top + scrollY - 56)
}
