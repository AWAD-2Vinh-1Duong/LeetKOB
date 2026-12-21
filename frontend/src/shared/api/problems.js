import { ProblemError } from './client.js';

// What the UI says for each slug declared in docs/contract/. A slug not listed here
// falls back to the server's `detail`, then its `title`.
/** @type {Record<string, string>} */
const MESSAGES = {
  'invalid-credentials': 'Email or password is wrong.',
  unauthenticated: 'Your session has ended. Please sign in again.',
  'lab-not-found': 'This lab does not exist or you cannot open it.',
  'submission-not-found':
    'This submission does not exist or you cannot open it.',
  'class-not-found': 'This class does not exist or you do not teach it.',
  'staff-only': 'Only teaching staff can do this.',
  'observer-only': 'Only read-only observers and admins can see this.',
  'forbidden-role': 'Only students can submit.',
  'lab-closed': 'The deadline has passed. Submissions are closed.',
  'payload-too-large': 'The code is too large (limit 64 KiB).',
  'review-pending':
    'Some verdicts still need a decision. Review them before publishing.',
  'evidence-not-in-source': 'An evidence line is blank or outside the code.',
  'invalid-cursor': 'The list changed. Reload it to continue.',
};

/**
 * @param {unknown} error
 * @returns {string} a sentence to show the user
 */
export function problemMessage(error) {
  if (error instanceof ProblemError) {
    return (
      MESSAGES[error.slug] ??
      error.problem.detail ??
      error.problem.title ??
      'Something went wrong.'
    );
  }
  return 'Something went wrong.';
}
