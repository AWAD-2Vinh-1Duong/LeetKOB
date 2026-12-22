const CHANNEL = 'submission_events';
const RECONNECT_MS = 1000;

/**
 * LISTENs on one pooled connection shared by every open stream. The connection is taken
 * with the first subscriber and given back with the last, so an idle API holds none.
 * Payloads come from the triggers in the `appeals` migration: `s:<submission>`, `l:<lab>`.
 */
export class PostgresSubmissionEventsRepository {
  /** @type {Map<string, Set<() => void>>} */
  #listeners = new Map();
  /** @type {Promise<import('pg').PoolClient> | null} */
  #connection = null;

  /** @param {{ pool: import('pg').Pool }} deps */
  constructor({ pool }) {
    this.pool = pool;
  }

  /** @type {import('./submission-events.repository.js').SubmissionEventsRepository['subscribe']} */
  subscribe = async ({ submissionId, labId }, listener) => {
    const keys = [`s:${submissionId}`, `l:${labId}`];
    for (const key of keys) {
      const set = this.#listeners.get(key) ?? new Set();
      this.#listeners.set(key, set.add(listener));
    }
    const unsubscribe = () => {
      for (const key of keys) {
        const set = this.#listeners.get(key);
        set?.delete(listener);
        if (set?.size === 0) this.#listeners.delete(key);
      }
      if (this.#listeners.size === 0) this.#disconnect();
    };
    try {
      await this.#connect();
    } catch (err) {
      unsubscribe();
      throw err;
    }
    return unsubscribe;
  };

  #connect() {
    this.#connection ??= this.#listen().catch((err) => {
      this.#connection = null;
      throw err;
    });
    return this.#connection;
  }

  async #listen() {
    const client = await this.pool.connect();
    client.on('notification', ({ payload }) => {
      for (const listener of this.#listeners.get(payload ?? '') ?? [])
        listener();
    });
    client.on('error', () => this.#reconnect());
    try {
      await client.query(`LISTEN ${CHANNEL}`);
    } catch (err) {
      client.release(true);
      throw err;
    }
    return client;
  }

  /** A notification sent while the connection was down is lost, so everyone reads again. */
  #reconnect() {
    this.#disconnect();
    setTimeout(() => {
      if (this.#listeners.size === 0) return;
      this.#connect().then(
        () => {
          for (const set of this.#listeners.values())
            for (const listener of set) listener();
        },
        () => this.#reconnect(),
      );
    }, RECONNECT_MS).unref();
  }

  /** Destroys the connection instead of returning it, so no pooled client keeps LISTENing. */
  #disconnect() {
    const connection = this.#connection;
    this.#connection = null;
    connection?.then(
      (client) => client.release(true),
      () => {},
    );
  }
}
