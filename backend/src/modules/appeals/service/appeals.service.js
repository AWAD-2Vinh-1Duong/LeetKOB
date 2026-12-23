import { randomUUID } from 'node:crypto';
import { assertStaff } from '../../auth/service/roles.js';
import { paginate } from '../../../shared/pagination.js';
import { ProblemError } from '../../../shared/problems.js';
import {
  activeDeduction,
  appealUntil,
  currentMark,
  markWithout,
  toAppealView,
  toResult,
} from './marks.js';

/** @typedef {import('../repository/appeals.repository.js').PublishedRecord} PublishedRecord */
/** @typedef {import('../repository/appeals.repository.js').Appeal} Appeal */
/** @typedef {import('../../labs/repository/labs.repository.js').Viewer} Viewer */

export class AppealService {
  /**
   * @param {{
   *   appealsRepository: import('../repository/appeals.repository.js').AppealsRepository,
   *   submissionRepository: import('../../submissions/repository/submissions.repository.js').SubmissionRepository,
   *   labRepository: import('../../labs/repository/labs.repository.js').LabRepository,
   *   now: () => Date,
   * }} deps
   */
  constructor({ appealsRepository, submissionRepository, labRepository, now }) {
    this.appealsRepository = appealsRepository;
    this.submissionRepository = submissionRepository;
    this.labRepository = labRepository;
    this.now = now;
  }

  /**
   * What publishing adds to a submission the caller may already see, or undefined.
   * @param {string} submissionId
   */
  async resultOf(submissionId) {
    const record = await this.appealsRepository.findPublished(submissionId);
    return (
      record && {
        deduction: activeDeduction(record),
        result: toResult(record),
      }
    );
  }

  /**
   * The published record, if this student may appeal now. The controller calls it before
   * it validates the body (contract section 2: the state of the lab answers first).
   * @param {Viewer} user
   * @param {string} submissionId
   * @returns {Promise<PublishedRecord>}
   */
  async openForAppeal(user, submissionId) {
    const submission = await this.submissionRepository.findById(submissionId);
    if (!submission || submission.studentId !== user.id) {
      throw new ProblemError(
        'submission-not-found',
        `No submission "${submissionId}" is open to you.`,
      );
    }
    const record = await this.appealsRepository.findPublished(submissionId);
    if (!record) {
      throw new ProblemError(
        'lab-not-published',
        'You can appeal once the marks of this lab are published.',
      );
    }
    const until = appealUntil(record);
    if (this.now() > until) {
      throw new ProblemError(
        'appeal-window-closed',
        `Appeals closed at ${until.toISOString()}.`,
      );
    }
    return record;
  }

  /**
   * @param {PublishedRecord} record a record from `openForAppeal`
   * @param {{ verdictId: string, reason: string }} input
   */
  async create(record, { verdictId, reason }) {
    if (!record.deductions.some((d) => d.verdictId === verdictId)) {
      throw new ProblemError(
        'not-a-deduction',
        'Only a deduction on this submission can be appealed.',
      );
    }
    /** @type {Appeal} */
    const appeal = {
      id: randomUUID(),
      verdictId,
      status: 'pending',
      reason,
      createdAt: this.now().toISOString(),
      decidedBy: null,
      decidedAt: null,
      decisionReason: null,
    };
    if (!(await this.appealsRepository.createAppeal(record, appeal))) {
      throw new ProblemError(
        'appeal-exists',
        'This deduction was already appealed. Each deduction can be appealed once.',
      );
    }
    return toAppealView(appeal);
  }

  /**
   * 404 for a lab the caller cannot see, then 403 for a student who can.
   * @param {Viewer} user
   * @param {string} labId
   */
  async assertLabStaff(user, labId) {
    if (!(await this.labRepository.findForUser(labId, user))) {
      throw new ProblemError(
        'lab-not-found',
        `No lab "${labId}" is open to you.`,
      );
    }
    assertStaff(user, 'Only TAs and admins handle appeals and marks.');
  }

  /**
   * @param {string} labId
   * @param {Appeal['status'] | undefined} status
   * @param {unknown} cursor
   */
  async listAppeals(labId, status, cursor) {
    const records = await this.appealsRepository.listPublished(
      labId,
      'appealed',
    );
    const all = records.flatMap((r) =>
      r.appeals.map((a) => toAppealItem(r, a)),
    );
    const items = all
      .filter((item) => !status || item.status === status)
      .sort(
        (a, b) =>
          a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
      );
    return {
      ...paginate(items, cursor, (item) => item.id),
      pendingCount: all.filter((item) => item.status === 'pending').length,
    };
  }

  /**
   * @param {Viewer} user
   * @param {string} labId
   * @param {string} appealId
   * @param {{ decision: 'accepted' | 'rejected', reason: string }} input
   */
  async decide(user, labId, appealId, { decision, reason }) {
    const owner = await this.appealsRepository.findByAppeal(labId, appealId);
    const changedAt = this.now().toISOString();
    const updated =
      owner &&
      (await this.appealsRepository.update(owner.submissionId, (record) => {
        const appeal = findAppeal(record, appealId);
        if (appeal.status !== 'pending') {
          throw new ProblemError(
            'appeal-decided',
            `This appeal was already ${appeal.status}.`,
          );
        }
        return {
          appeal: {
            ...appeal,
            status: decision,
            decidedBy: user.id,
            decidedAt: changedAt,
            decisionReason: reason,
          },
          ...(decision === 'accepted'
            ? {
                change: {
                  kind: 'appeal',
                  oldMark: currentMark(record),
                  newMark: markWithout(record, appeal.verdictId),
                  reason,
                  changedBy: user.id,
                  changedAt,
                },
              }
            : {}),
        };
      }));
    if (!updated) {
      throw new ProblemError(
        'appeal-not-found',
        `No appeal "${appealId}" in lab "${labId}".`,
      );
    }
    return toAppealItem(updated, findAppeal(updated, appealId));
  }

  /**
   * @param {string} labId
   * @param {unknown} cursor
   */
  async listResults(labId, cursor) {
    await this.#assertPublished(labId);
    const items = (await this.appealsRepository.listPublished(labId, 'graded'))
      .sort((a, b) => a.studentId.localeCompare(b.studentId))
      .map(toResultItem);
    return paginate(items, cursor, (item) => item.submissionId);
  }

  /**
   * @param {Viewer} user
   * @param {string} labId
   * @param {string} submissionId
   * @param {{ mark: number, reason: string, idempotencyKey: string }} input
   */
  async correct(user, labId, submissionId, { mark, reason, idempotencyKey }) {
    const submission = await this.submissionRepository.findById(submissionId);
    if (submission?.labId !== labId) {
      throw new ProblemError(
        'submission-not-found',
        `No submission "${submissionId}" in lab "${labId}".`,
      );
    }
    await this.#assertPublished(labId);
    const changedAt = this.now().toISOString();
    let replayed = false;
    const updated = await this.appealsRepository.update(
      submissionId,
      (record) => {
        // A retry must not put an old mark back over a newer one.
        const earlier = record.changes.find(
          (c) => c.idempotencyKey === idempotencyKey,
        );
        if (earlier) {
          if (
            earlier.newMark !== mark ||
            earlier.reason !== reason ||
            earlier.changedBy !== user.id
          ) {
            throw new ProblemError(
              'idempotency-key-reused',
              'This Idempotency-Key was first used with a different correction.',
            );
          }
          replayed = true;
          return {};
        }
        const oldMark = currentMark(record);
        if (oldMark === mark) {
          throw new ProblemError(
            'mark-unchanged',
            `The mark is already ${mark}.`,
          );
        }
        return {
          change: {
            kind: 'correction',
            oldMark,
            newMark: mark,
            reason,
            changedBy: user.id,
            changedAt,
            idempotencyKey,
          },
        };
      },
    );
    if (!updated) {
      // Only a submission sent after an early publication (before PA5) gets here.
      throw new ProblemError(
        'lab-not-published',
        'This submission is not part of the publication.',
      );
    }
    return { item: toResultItem(updated), replayed };
  }

  /** @param {string} labId */
  async #assertPublished(labId) {
    if (!(await this.appealsRepository.publishedAt(labId))) {
      throw new ProblemError(
        'lab-not-published',
        'This lab has no published marks yet.',
      );
    }
  }
}

/** @param {PublishedRecord} record */
const toResultItem = (record) => ({
  submissionId: record.submissionId,
  studentId: record.studentId,
  ...toResult(record),
});

/** @param {PublishedRecord} record @param {string} appealId */
function findAppeal(record, appealId) {
  const appeal = record.appeals.find((a) => a.id === appealId);
  if (!appeal) throw new Error(`Appeal ${appealId} left its submission`);
  return appeal;
}

/** @param {PublishedRecord} record @param {Appeal} appeal */
function toAppealItem(record, appeal) {
  const deduction = record.deductions.find(
    (d) => d.verdictId === appeal.verdictId,
  );
  if (!deduction) throw new Error(`Appeal ${appeal.id} has no deduction`);
  return {
    ...toAppealView(appeal),
    ...deduction,
    submissionId: record.submissionId,
    studentId: record.studentId,
    source: record.source,
    mark: currentMark(record),
  };
}
