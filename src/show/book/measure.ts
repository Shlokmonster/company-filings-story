/* How wide words are, so they can be given their place before they are drawn. */

const FONTS = {
  display: "400 condensed $ Display",
  text: "400 $ Text",
  sans: "700 $ Hanken",
  pen: "400 $ Pen",
  signA: '400 $ "Sign A"',
  signB: '400 $ "Sign B"',
  signC: '400 $ "Sign C"',
}
export type Font = keyof typeof FONTS
export const fontAt = (font: Font, size: number) => FONTS[font].replace("$", `${size}px`)

/** Every font the book draws with. They must have arrived before anything is measured. */
export const loadFonts = () =>
  Promise.allSettled(
    (Object.keys(FONTS) as Font[]).map((font) => document.fonts.load(fontAt(font, 60), "₹18.4 lakh Every")),
  )

export type WidthOf = (text: string, font: Font, size: number) => number

/** The true widths, from the browser itself. */
export function browserWidths(): WidthOf {
  const g = document.createElement("canvas").getContext("2d")!
  return (text, font, size) => {
    g.font = fontAt(font, size)
    return g.measureText(text).width
  }
}

/** Breaks a text into lines that fit a column, the way the browser will. */
export function wrap(text: string, width: number, widthOf: (text: string) => number): string[] {
  const lines: string[] = []
  for (const word of text.split(" ")) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word
    if (lines.length && widthOf(longer) <= width) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}
