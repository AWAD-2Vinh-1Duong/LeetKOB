/**
 * Nearest-rank percentile of numeric values; null for an empty list.
 * @param {number[]} values
 * @param {number} p 0..1
 * @returns {number | null}
 */
export function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil(p * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank))];
}

/**
 * @param {number} value
 * @param {number} [digits]
 * @returns {number}
 */
export function round(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * Milliseconds to seconds, rounded to 3 decimals.
 * @param {number | null} ms
 * @returns {number | null}
 */
export function msToSeconds(ms) {
  return ms === null ? null : round(ms / 1000);
}
