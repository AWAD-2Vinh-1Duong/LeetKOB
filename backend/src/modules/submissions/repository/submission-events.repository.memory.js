// shortcut: single-process events for tests, which call `emit` themselves; production
// uses PostgresSubmissionEventsRepository.
export class InMemorySubmissionEventsRepository {
  /** @type {Set<() => void>} */
  listeners = new Set();

  /** @type {import('./submission-events.repository.js').SubmissionEventsRepository['subscribe']} */
  subscribe = async (_scope, listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  emit() {
    for (const listener of this.listeners) listener();
  }
}
