import type { Filing } from "@/read/filing"

const numberOf = (f: Filing) => /^(\D*)(\d+)$/.exec(f.id)

/**
 * Filing numbers normally go up with the date. Sorts the filings by number and splits them into the ones
 * that follow this and the few that don't. Gives nothing when the numbers in this file have no such order.
 */
export function numberOrder(filings: Filing[]): { inStep: Filing[]; outOfStep: Filing[] } | null {
  const numbered = filings.filter(numberOf)
  if (numbered.length < 5 || new Set(numbered.map((f) => numberOf(f)![1])).size > 1) return null
  const sorted = numbered.sort((a, b) => +numberOf(a)![2] - +numberOf(b)![2] || (a.filed < b.filed ? -1 : 1))

  // the longest run of filings whose dates never go back: for each one, the best run that ends there
  const best = sorted.map(() => ({ length: 1, from: -1 }))
  sorted.forEach((f, i) => {
    for (let j = 0; j < i; j++)
      if (sorted[j].filed <= f.filed && best[j].length + 1 > best[i].length)
        best[i] = { length: best[j].length + 1, from: j }
  })
  let i = best.reduce((top, b, j) => (b.length > best[top].length ? j : top), 0)
  const inStep = new Set<Filing>()
  for (; i >= 0; i = best[i].from) inStep.add(sorted[i])

  const outOfStep = sorted.filter((f) => !inStep.has(f))
  if (outOfStep.length > numbered.length / 5) return null
  return { inStep: sorted.filter((f) => inStep.has(f)), outOfStep }
}

/** The filings just before and just after this one, by number. */
export function neighbours(filing: Filing, inStep: Filing[]): [Filing | null, Filing | null] {
  const n = +numberOf(filing)![2]
  const others = inStep.filter((f) => f !== filing)
  return [
    others.findLast((f) => +numberOf(f)![2] < n) ?? null,
    others.find((f) => +numberOf(f)![2] > n) ?? null,
  ]
}
