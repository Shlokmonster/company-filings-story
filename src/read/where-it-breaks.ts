const STRING = /"(?:[^"\\\n]|\\.)*"/y
const PLAIN = /"(?:[^"\\\n]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y
const DEEPEST = 200

/**
 * Finds the line where a text stops being JSON, and whether it was simply cut short.
 * JSON.parse knows too, but every browser words it differently and Safari leaves the place out.
 */
export function whereItBreaks(text: string): { line: number; cutShort: boolean } {
  let at = 0
  const space = () => {
    while (at < text.length && " \t\r\n".includes(text[at])) at++
  }
  const take = (wanted: string | RegExp) => {
    space()
    if (typeof wanted === "string") {
      if (text[at] !== wanted) return false
      at++
      return true
    }
    wanted.lastIndex = at
    if (!wanted.test(text)) return false
    at = wanted.lastIndex
    return true
  }
  /** Walks over one value. Stops, and returns false, at the first thing that doesn't belong. */
  const value = (depth: number): boolean => {
    if (depth > DEEPEST) return false
    if (take(PLAIN)) return true
    if (take("[")) {
      if (take("]")) return true
      do if (!value(depth + 1)) return false
      while (take(","))
      return take("]")
    }
    if (take("{")) {
      if (take("}")) return true
      do if (!(take(STRING) && take(":") && value(depth + 1))) return false
      while (take(","))
      return take("}")
    }
    return false
  }
  value(0)
  space()
  const rest = text.slice(at)
  // nothing is left, or only the beginning of a word or a string
  const cutShort = /^("[^"\n]*|[\w.+-]*)$/.test(rest)
  return { line: text.slice(0, at).split("\n").length, cutShort }
}
