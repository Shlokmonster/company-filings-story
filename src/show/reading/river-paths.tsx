import type { drawRiver } from "./river"

/** The river, painted with ink, gold and red. */
export const RiverPaths = ({ ink, gold, red }: ReturnType<typeof drawRiver>) => (
  <>
    <path className="ink" d={ink} />
    <path className="gold" d={gold} />
    <path className="red" d={red} />
  </>
)
