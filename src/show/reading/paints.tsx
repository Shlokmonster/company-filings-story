import gold from "@/pictures/gold.webp"
import ink from "@/pictures/ink.webp"

/** The ink, the gold, the light on folded paper and the worn rubber of a stamp. Every drawing uses these. */
export function Paints() {
  return (
    <svg className="paints" aria-hidden="true">
      <pattern id="ink" width="768" height="1536" patternUnits="userSpaceOnUse">
        <image href={ink} width="768" height="1536" />
      </pattern>
      <pattern id="gold" width="300" height="1200" patternUnits="userSpaceOnUse">
        <image href={gold} width="300" height="1200" preserveAspectRatio="none" />
      </pattern>
      <linearGradient id="towards-light">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.28" />
      </linearGradient>
      <linearGradient id="away-from-light">
        <stop offset="0" stopColor="#1b0b22" stopOpacity="0.27" />
        <stop offset="1" stopColor="#1b0b22" stopOpacity="0.05" />
      </linearGradient>
      <filter id="worn" x="0" y="0" width="1" height="1">
        <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="4" />
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.6 3.05" />
        <feComposite in="SourceGraphic" operator="in" />
      </filter>
    </svg>
  )
}
