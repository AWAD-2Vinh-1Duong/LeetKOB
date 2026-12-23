import { ProblemError } from '../../../shared/problems.js';

/**
 * Throws `403 staff-only` for a student or a read-only observer. Admins and TAs pass.
 * @param {{ role: 'admin' | 'ta' | 'student' | 'observer' }} user
 * @param {string} detail
 */
export function assertStaff(user, detail) {
  if (user.role !== 'admin' && user.role !== 'ta') {
    throw new ProblemError('staff-only', detail);
  }
}
