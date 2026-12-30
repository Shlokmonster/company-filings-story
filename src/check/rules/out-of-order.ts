import type { Filing } from "@/read/filing"
import { neighbours, numberOrder } from "../number-order"

export interface OutOfOrder {
  rule: "out of order"
  /** Each filing whose date doesn't fit its number, with the filings numbered just before and after it. */
  filings: { filing: Filing; before: Filing | null; after: Filing | null }[]
}

/** Finds filings with an early number and a late date, or the other way round. One of the two may be wrong. */
export function outOfOrder(filings: Filing[]): OutOfOrder[] {
  const order = numberOrder(filings)
  if (!order?.outOfStep.length) return []
  return [
    {
      rule: "out of order",
      filings: order.outOfStep.map((filing) => {
        const [before, after] = neighbours(filing, order.inStep)
        return { filing, before, after }
      }),
    },
  ]
}
