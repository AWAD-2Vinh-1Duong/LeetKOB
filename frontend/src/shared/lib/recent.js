// The API has no "my labs" list yet, so the browser remembers what
// this user opened. It is a convenience only: the server still decides what they may see.

const LIMIT = 8;

/** @typedef {{ id: string, title: string, at: number }} RecentLab */

/**
 * @template T
 * @param {Pick<Storage, 'getItem'>} storage
 * @param {string} key
 * @returns {T[]}
 */
function read(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

/** @param {string} userId */
const labsKey = (userId) => `leetkob.recent-labs.${userId}`;

/**
 * @param {Pick<Storage, 'getItem'>} storage
 * @param {string} userId
 * @returns {RecentLab[]}
 */
export function recentLabs(storage, userId) {
  return read(storage, labsKey(userId));
}

/**
 * Moves the lab to the top of the list, keeping at most 8.
 * @param {Pick<Storage, 'getItem' | 'setItem'>} storage
 * @param {string} userId
 * @param {{ id: string, title: string }} lab
 * @param {number} [now]
 */
export function rememberLab(storage, userId, lab, now = Date.now()) {
  /** @type {RecentLab[]} */
  const list = read(storage, labsKey(userId));
  const next = [
    { id: lab.id, title: lab.title, at: now },
    ...list.filter((l) => l.id !== lab.id),
  ];
  storage.setItem(labsKey(userId), JSON.stringify(next.slice(0, LIMIT)));
}
