/** @typedef {import('../api/submissions.api.js').SubmissionStatus} SubmissionStatus */

const FINAL = new Set(['judged', 'failed']);

/** @param {SubmissionStatus | undefined} status */
export function isFinalStatus(status) {
  return status !== undefined && FINAL.has(status);
}

/**
 * How often to poll GET /submissions/{id} while the event stream is down. A judged
 * submission still changes later (publishing, an appeal), so polling slows but goes on.
 * @param {SubmissionStatus | undefined} status
 * @param {boolean} live the event stream is connected
 * @returns {number | false} milliseconds, or false while the stream does the work
 */
export function pollInterval(status, live) {
  if (live) return false;
  return isFinalStatus(status) ? 15_000 : 2000;
}

/**
 * Wait before opening the stream again: 1 s, doubling to 15 s.
 * @param {number} failures in a row
 */
export function reconnectDelay(failures) {
  return Math.min(1000 * 2 ** failures, 15_000);
}

/**
 * Reads a value that the event stream may push meanwhile. Whatever was pushed during the
 * read is newer than its answer, which may have been on its way for a while, so it wins;
 * also over a failed read.
 * @template T
 * @param {() => Promise<T>} read
 * @param {() => T | undefined} pushed the last value the stream pushed
 * @returns {Promise<T>}
 */
export async function readUnlessPushed(read, pushed) {
  const before = pushed();
  const newer = () => {
    const now = pushed();
    return now === before ? undefined : now;
  };
  try {
    const value = await read();
    return newer() ?? value;
  } catch (err) {
    const value = newer();
    if (value === undefined) throw err;
    return value;
  }
}
