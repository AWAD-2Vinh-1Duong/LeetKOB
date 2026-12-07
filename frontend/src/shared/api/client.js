// One HTTP client for every feature. It adds the bearer token and the Idempotency-Key,
// and turns every non-2xx answer into a ProblemError (RFC 9457, docs/contract/).

const PROBLEM_TYPE_PREFIX = 'https://leettkob.dev/problems/';

/**
 * @typedef {object} ProblemBody
 * @property {string} type
 * @property {string} title
 * @property {number} status
 * @property {string} [detail]
 * @property {string} [instance]
 * @property {Array<{ path: string, message: string }>} [errors]
 */

export class ProblemError extends Error {
  /**
   * @param {ProblemBody} problem
   */
  constructor(problem) {
    super(problem.detail ?? problem.title);
    this.name = 'ProblemError';
    this.problem = problem;
    this.status = problem.status;
    /** The slug from `type`, or `type` itself when it is not one of ours. */
    this.slug = problem.type.startsWith(PROBLEM_TYPE_PREFIX)
      ? problem.type.slice(PROBLEM_TYPE_PREFIX.length)
      : problem.type;
  }
}

/** @returns {string} a fresh key; keep it for every retry of the same action. */
export function newIdempotencyKey() {
  return crypto.randomUUID();
}

/**
 * @param {Response} response
 * @returns {Promise<ProblemBody>}
 */
async function readProblem(response) {
  const text = await response.text();
  try {
    const body = JSON.parse(text);
    if (
      body &&
      typeof body.type === 'string' &&
      typeof body.title === 'string' &&
      typeof body.status === 'number'
    ) {
      return body;
    }
  } catch {
    // Not JSON: a proxy page or a crash. Fall through to a generic problem.
  }
  return {
    type: 'about:blank',
    title: response.statusText || 'Unexpected response',
    status: response.status,
  };
}

/**
 * @typedef {object} RequestOptions
 * @property {unknown} [body] sent as JSON when present
 * @property {string} [idempotencyKey] sent as `Idempotency-Key`
 * @property {Record<string, string | undefined>} [query]
 * @property {AbortSignal} [signal]
 */

/**
 * @typedef {object} ApiClient
 * @property {<T>(method: string, path: string, options?: RequestOptions) => Promise<T>} request
 */

/**
 * @param {object} deps
 * @param {string} deps.baseUrl e.g. `/api`
 * @param {() => string | null} deps.getToken
 * @param {() => void} [deps.onUnauthenticated] called on any 401 sent with a token
 * @param {typeof fetch} [deps.fetchImpl]
 * @returns {ApiClient}
 */
export function createApiClient({
  baseUrl,
  getToken,
  onUnauthenticated,
  fetchImpl = (...args) => fetch(...args),
}) {
  return {
    async request(method, path, options = {}) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(options.query ?? {})) {
        if (value !== undefined) params.set(key, value);
      }
      const qs = params.size > 0 ? `?${params}` : '';

      /** @type {Record<string, string>} */
      const headers = { Accept: 'application/json, application/problem+json' };
      const token = getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      if (options.idempotencyKey) {
        headers['Idempotency-Key'] = options.idempotencyKey;
      }
      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      let response;
      try {
        response = await fetchImpl(`${baseUrl}${path}${qs}`, {
          method,
          headers,
          body:
            options.body === undefined
              ? undefined
              : JSON.stringify(options.body),
          signal: options.signal,
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') throw err;
        throw new ProblemError({
          type: 'about:blank',
          title: 'Network error',
          status: 0,
          detail: 'The server could not be reached.',
        });
      }

      if (!response.ok) {
        const problem = await readProblem(response);
        if (response.status === 401 && token) onUnauthenticated?.();
        throw new ProblemError(problem);
      }
      if (response.status === 204) return /** @type {any} */ (undefined);
      return response.json();
    },
  };
}
