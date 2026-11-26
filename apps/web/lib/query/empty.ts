/**
 * Stable empty list for query defaults: `const { data: rows = EMPTY_LIST } = useX()`.
 *
 * A literal `= []` creates a new array on every render while data is loading or failed,
 * so any effect depending on it re-runs, sets state, re-renders, and loops forever
 * ("Maximum update depth exceeded"). Frozen so accidental mutation throws.
 */
export const EMPTY_LIST = Object.freeze([]) as unknown as never[];
