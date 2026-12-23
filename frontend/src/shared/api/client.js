// One HTTP client for every feature. It adds the bearer token and the Idempotency-Key,
// and turns every non-2xx answer into a ProblemError (RFC 9457, docs/contract/).

import { readEvents } from './event-stream.js';

/** The server pings every 15 s, so a stream silent for this long is dead. */
const STREAM_IDLE_MS = 45_000;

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
 * @property {(path: string, options: { signal: AbortSignal, onEvent: (event: import('./event-stream.js').ServerEvent) => void }) => Promise<void>} stream
 *   reads server-sent events until the server ends the stream, and rejects when nothing
 *   arrives for 45 s; `EventSource` cannot send the bearer token
 */

/**
 * @param {object} deps
 * @param {string} deps.baseUrl e.g. `/api`
 * @param {() => string | null} deps.getToken
 * @param {() => void} [deps.onUnauthenticated] called on any 401 sent with a token
 * @param {typeof fetch} [deps.fetchImpl]
 * @param {number} [deps.streamIdleMs]
 * @returns {ApiClient}
 */
export function createApiClient({
  baseUrl,
  getToken,
  onUnauthenticated,
  fetchImpl = (...args) => fetch(...args),
  streamIdleMs = STREAM_IDLE_MS,
}) {
  /**
   * @param {string} url
   * @param {RequestInit & { headers: Record<string, string> }} init
   * @returns {Promise<Response>} a 2xx response
   */
  async function send(url, init) {
    const token = getToken();
    if (token) init.headers.Authorization = `Bearer ${token}`;
    let response;
    try {
      response = await fetchImpl(`${baseUrl}${url}`, init);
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
    return response;
  }

  return {
    async stream(path, { signal, onEvent }) {
      const idle = new AbortController();
      /** @type {ReturnType<typeof setTimeout> | undefined} */
      let timer;
      const alive = () => {
        clearTimeout(timer);
        timer = setTimeout(() => idle.abort(), streamIdleMs);
      };
      alive();
      try {
        const response = await send(path, {
          headers: { Accept: 'text/event-stream' },
          signal: AbortSignal.any([signal, idle.signal]),
        });
        if (response.body) await readEvents(response.body, onEvent, alive);
      } finally {
        clearTimeout(timer);
      }
    },

    async request(method, path, options = {}) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(options.query ?? {})) {
        if (value !== undefined) params.set(key, value);
      }
      const qs = params.size > 0 ? `?${params}` : '';

      /** @type {Record<string, string>} */
      const headers = { Accept: 'application/json, application/problem+json' };
      if (options.idempotencyKey) {
        headers['Idempotency-Key'] = options.idempotencyKey;
      }
      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      const response = await send(`${path}${qs}`, {
        method,
        headers,
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: options.signal,
      });
      if (response.status === 204) return /** @type {any} */ (undefined);
      return response.json();
    },
  };
}
