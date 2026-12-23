import { ProblemError } from './problems.js';

const PAGE_SIZE = 50;

/**
 * One page of an ordered list. The cursor is the id of the last item of the page before.
 * @template T
 * @param {T[]} items
 * @param {unknown} cursor
 * @param {(item: T) => string} idOf
 * @returns {{ items: T[], nextCursor?: string }}
 */
export function paginate(items, cursor, idOf) {
  const first =
    cursor === undefined
      ? 0
      : items.findIndex((item) => idOf(item) === cursor) + 1;
  if (cursor !== undefined && first === 0) {
    throw new ProblemError(
      'invalid-cursor',
      'The list changed. Restart at the first page.',
    );
  }
  const page = items.slice(first, first + PAGE_SIZE);
  const last = page.at(-1);
  return {
    items: page,
    ...(last && first + page.length < items.length
      ? { nextCursor: idOf(last) }
      : {}),
  };
}
