// RFC 9457 problem types. Slugs and titles are fixed by the endpoint contracts in docs/contract/.
export const PROBLEMS = /** @type {const} */ ({
  'validation-error': { status: 400, title: 'Request body is invalid' },
  'review-pending': {
    status: 409,
    title: 'Review queue has pending decisions',
  },
  'lab-still-open': { status: 409, title: 'Lab is still open' },
  'judging-pending': { status: 409, title: 'Submissions are being judged' },
  'lab-published': { status: 409, title: 'Lab is already published' },
  'lab-not-published': { status: 409, title: 'Lab is not published yet' },
  'appeal-window-closed': { status: 409, title: 'Appeals are closed' },
  'not-a-deduction': { status: 409, title: 'Nothing to appeal here' },
  'appeal-exists': { status: 409, title: 'Deduction was already appealed' },
  'appeal-decided': { status: 409, title: 'Appeal was already decided' },
  'mark-unchanged': { status: 409, title: 'Mark already has this value' },
  'student-only': { status: 403, title: 'Only students may do this' },
  'appeal-not-found': { status: 404, title: 'Appeal not found' },
  'invalid-cursor': { status: 400, title: 'Invalid pagination cursor' },
  'idempotency-key-missing': {
    status: 400,
    title: 'Idempotency-Key header is required',
  },
  unauthenticated: { status: 401, title: 'Authentication required' },
  'invalid-credentials': { status: 401, title: 'Email or password is wrong' },
  'forbidden-role': { status: 403, title: 'Only students may submit' },
  'staff-only': { status: 403, title: 'Only staff may do this' },
  'observer-only': {
    status: 403,
    title: 'Only observers may read observability',
  },
  'lab-not-found': { status: 404, title: 'Lab not found' },
  'class-not-found': { status: 404, title: 'Class not found' },
  'submission-not-found': { status: 404, title: 'Submission not found' },
  'verdict-not-found': { status: 404, title: 'Verdict not found' },
  'lab-closed': { status: 409, title: 'Lab is closed for submissions' },
  'payload-too-large': { status: 413, title: 'Request body is too large' },
  'idempotency-key-reused': {
    status: 422,
    title: 'Idempotency-Key was used with a different request',
  },
  'evidence-not-in-source': {
    status: 422,
    title: 'Evidence line is not in the source',
  },
  'internal-error': { status: 500, title: 'Internal server error' },
});

/** @typedef {keyof typeof PROBLEMS} ProblemSlug */

export class ProblemError extends Error {
  /**
   * @param {ProblemSlug} slug
   * @param {string} detail
   * @param {Record<string, unknown>} [extensions]
   */
  constructor(slug, detail, extensions = {}) {
    super(detail);
    this.slug = slug;
    this.extensions = extensions;
  }
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {ProblemError} err
 */
export function sendProblem(req, res, err) {
  const { status, title } = PROBLEMS[err.slug];
  res
    .status(status)
    .type('application/problem+json')
    .send(
      JSON.stringify({
        type: `https://leettkob.dev/problems/${err.slug}`,
        title,
        status,
        detail: err.message,
        instance: req.originalUrl.split('?')[0],
        ...err.extensions,
      }),
    );
}
