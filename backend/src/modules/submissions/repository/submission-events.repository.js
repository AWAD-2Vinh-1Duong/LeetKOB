/**
 * Tells the API that something visible about a submission may have changed: its status,
 * the publication of its lab, an appeal or its mark. It carries no data; the listener
 * reads the submission again. Implementations: `submission-events.repository.memory.js`
 * (tests) and `submission-events.repository.postgres.js`.
 *
 * @typedef {{ submissionId: string, labId: string }} EventScope
 * @typedef {{
 *   subscribe(scope: EventScope, listener: () => void): Promise<() => void>,
 * }} SubmissionEventsRepository
 */

export {};
