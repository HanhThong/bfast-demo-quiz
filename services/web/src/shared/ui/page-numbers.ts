/**
 * Always the first and the last, the current one with a neighbour on each side, and null where a run is
 * left out (drawn as "…").
 */
export function pageNumbers(page: number, count: number): (number | null)[] {
  const shown = [...new Set([1, page - 1, page, page + 1, count])].filter((each) => each >= 1 && each <= count).sort((a, b) => a - b)
  return shown.flatMap((each, index) => {
    const before = shown[index - 1]
    if (before === undefined || each === before + 1) return [each]
    // A gap of exactly one page shows that page rather than an ellipsis standing in for it.
    return each === before + 2 ? [before + 1, each] : [null, each]
  })
}
