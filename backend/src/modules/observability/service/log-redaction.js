// Guardrail: log rows never carry secrets, student identity or submitted code.
// Forbidden field names are dropped; string values are redacted for emails and truncated.

const FORBIDDEN_EXACT = new Set([
  'password',
  'passwordhash',
  'secret',
  'jwtsecret',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'apikey',
  'prompt',
  'response',
  'source',
  'email',
  'studentemail',
  'studentname',
  'mssv',
]);

const FORBIDDEN_SUFFIXES = [
  'apikey',
  'password',
  'secret',
  'token',
  'email',
  'prompt',
];
const EMAIL_LIKE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const MAX_STRING = 300;
const MAX_ARRAY = 20;

/**
 * @param {string} key
 * @returns {boolean}
 */
export function isForbiddenLogKey(key) {
  const normalized = key.toLowerCase().replace(/[-_]/g, '');
  if (FORBIDDEN_EXACT.has(normalized)) return true;
  return FORBIDDEN_SUFFIXES.some(
    (suffix) => normalized !== suffix && normalized.endsWith(suffix),
  );
}

/**
 * @param {string} value
 * @returns {string}
 */
export function sanitizeLogText(value) {
  return value.replace(EMAIL_LIKE, '[redacted-email]').slice(0, MAX_STRING);
}

/**
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
function sanitizeValue(value, depth = 0) {
  if (
    value === null ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (typeof value === 'string') return sanitizeLogText(value);
  if (depth >= 2) return '[truncated]';
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY)
      .map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    return sanitizeFields(
      /** @type {Record<string, unknown>} */ (value),
      depth + 1,
    );
  }
  return undefined;
}

/**
 * @param {Record<string, unknown> | undefined | null} fields
 * @param {number} [depth]
 * @returns {Record<string, unknown>}
 */
export function sanitizeFields(fields, depth = 0) {
  /** @type {Record<string, unknown>} */
  const out = {};
  if (!fields || typeof fields !== 'object') return out;
  for (const [key, value] of Object.entries(fields)) {
    if (isForbiddenLogKey(key)) continue;
    const clean = sanitizeValue(value, depth);
    if (clean !== undefined) out[key] = clean;
  }
  return out;
}
