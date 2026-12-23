const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * How long until a deadline, or since it passed, in words a student reads at a glance.
 * @param {string | Date} deadline
 * @param {number} [now]
 * @returns {{ open: boolean, text: string }}
 */
export function describeDeadline(deadline, now = Date.now()) {
  const diff = new Date(deadline).getTime() - now;
  const span = formatSpan(Math.abs(diff));
  return diff > 0
    ? { open: true, text: `Closes in ${span}` }
    : { open: false, text: `Closed ${span} ago` };
}

/** @param {number} ms */
export function formatSpan(ms) {
  if (ms < MINUTE) return 'less than a minute';
  if (ms < HOUR) return plural(Math.floor(ms / MINUTE), 'minute');
  if (ms < DAY) {
    const h = Math.floor(ms / HOUR);
    const m = Math.floor((ms % HOUR) / MINUTE);
    return m
      ? `${plural(h, 'hour')} ${plural(m, 'minute')}`
      : plural(h, 'hour');
  }
  const d = Math.floor(ms / DAY);
  const h = Math.floor((ms % DAY) / HOUR);
  return h ? `${plural(d, 'day')} ${plural(h, 'hour')}` : plural(d, 'day');
}

/** @param {number} n @param {string} word */
function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** @param {string | Date} value */
export function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
