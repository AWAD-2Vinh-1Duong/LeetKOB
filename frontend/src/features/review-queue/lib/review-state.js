// Pure helpers behind the review screen, kept out of React so they can be tested.

/** @typedef {import('../api/review-queue.api.js').ReviewItem} ReviewItem */
/** @typedef {'todo' | 'done' | 'all'} QueueFilter */

/** @param {ReviewItem} item */
export const isDecided = (item) => item.decision !== null;

/**
 * @param {ReviewItem[]} items
 * @returns {Record<QueueFilter, number>}
 */
export function countByFilter(items) {
  const done = items.filter(isDecided).length;
  return { todo: items.length - done, done, all: items.length };
}

/**
 * @param {ReviewItem[]} items
 * @param {QueueFilter} filter
 */
export function applyFilter(items, filter) {
  if (filter === 'todo') return items.filter((item) => !isDecided(item));
  if (filter === 'done') return items.filter(isDecided);
  return items;
}

/**
 * The lines a TA starts from: their own decision if there is one, else the proposal's.
 * @param {ReviewItem} item
 * @returns {number[]}
 */
export function initialEvidence(item) {
  const evidence = item.decision
    ? item.decision.evidence
    : item.proposal.evidence;
  return [...new Set(evidence.map((e) => e.line))].sort((a, b) => a - b);
}

/**
 * @param {number[]} lines
 * @param {number} line
 */
export function toggleLine(lines, line) {
  return lines.includes(line)
    ? lines.filter((l) => l !== line)
    : [...lines, line].sort((a, b) => a - b);
}

/**
 * The item to open after a decision: the next undecided one after `currentId`, wrapping
 * around, or null when every item is decided.
 * @param {ReviewItem[]} items
 * @param {string} currentId
 * @returns {string | null}
 */
export function nextUndecided(items, currentId) {
  const start = items.findIndex((item) => item.id === currentId);
  for (let step = 1; step <= items.length; step++) {
    const item = items[(start + step) % items.length];
    if (item && !isDecided(item) && item.id !== currentId) return item.id;
  }
  return null;
}

/**
 * The item `delta` places away within the visible list, clamped at both ends.
 * @param {ReviewItem[]} visible
 * @param {string | null} currentId
 * @param {number} delta
 * @returns {string | null}
 */
export function stepSelection(visible, currentId, delta) {
  if (visible.length === 0) return null;
  const index = visible.findIndex((item) => item.id === currentId);
  if (index === -1) return visible[0].id;
  const next = Math.min(visible.length - 1, Math.max(0, index + delta));
  return visible[next].id;
}

/**
 * Replaces one item in every loaded page after the server answered a decision.
 * @param {{ pages: Array<{ items: ReviewItem[], nextCursor?: string }>, pageParams: unknown[] } | undefined} data
 * @param {ReviewItem} updated
 */
export function replaceItem(data, updated) {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.id === updated.id ? updated : item,
      ),
    })),
  };
}

/**
 * Totals shown before publishing.
 * @param {ReviewItem[]} items
 */
export function publishSummary(items) {
  let violations = 0;
  let passes = 0;
  let deduction = 0;
  const students = new Set();
  for (const item of items) {
    if (!item.decision) continue;
    if (item.decision.verdict === 'violation') {
      violations++;
      deduction += item.decision.deduction;
      students.add(item.studentId);
    } else {
      passes++;
    }
  }
  return {
    violations,
    passes,
    deduction,
    studentsWithDeductions: students.size,
  };
}
