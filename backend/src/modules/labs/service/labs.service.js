import { createHash, randomUUID } from 'node:crypto';
import { assertStaff } from '../../auth/service/roles.js';
import { paginate } from '../../../shared/pagination.js';
import { ProblemError } from '../../../shared/problems.js';

/** @typedef {import('../repository/labs.repository.js').Lab} Lab */
/** @typedef {import('../repository/labs.repository.js').Viewer} Viewer */
/** @typedef {import('../../grading/repository/judge-jobs.repository.js').ReviewRow} ReviewRow */
/** @typedef {import('../../grading/repository/judge-jobs.repository.js').Decision} Decision */
/** @typedef {Omit<ReviewRow, 'proposal' | 'decision'> & { constraint: string, deduction: number, proposal: ReviewRow['proposal'], decision: Decision | null }} ReviewItem */

export class LabService {
  /**
   * @param {{
   *   labRepository: import('../repository/labs.repository.js').LabRepository,
   *   judgeJobsRepository?: import('../../grading/repository/judge-jobs.repository.js').JudgeJobsRepository,
   *   now?: () => Date,
   * }} deps
   */
  constructor({ labRepository, judgeJobsRepository, now = () => new Date() }) {
    this.labRepository = labRepository;
    this.judgeJobsRepository = judgeJobsRepository;
    this.now = now;
  }

  /**
   * The lab, or 404 for one that is missing and for one the caller cannot see, so
   * a TA of another class cannot tell that the lab exists.
   * @param {Viewer} user
   * @param {string} labId
   * @returns {Promise<Lab>}
   */
  async getVisible(user, labId) {
    const lab = await this.labRepository.findForUser(labId, user);
    if (!lab) {
      throw new ProblemError(
        'lab-not-found',
        `No lab "${labId}" is open to you.`,
      );
    }
    return lab;
  }

  /**
   * Creates a lab. A TA of another class and a class that does not exist get the same error.
   * @param {Viewer} user
   * @param {{
   *   classId: string, title: string, statement: string,
   *   tests: Array<{ input: string, expectedOutput: string }>,
   *   constraints: Array<{ text: string, deduction: number }>,
   *   deadline: Date,
   * }} input
   * @returns {Promise<Lab>}
   */
  async create(user, input) {
    assertStaff(user, 'Only TAs and admins create labs.');
    if (!(await this.labRepository.canManageClass(user, input.classId))) {
      throw new ProblemError(
        'class-not-found',
        `No class "${input.classId}" is open to you.`,
      );
    }
    return this.labRepository.create({
      id: randomUUID(),
      classId: input.classId,
      title: input.title,
      statement: input.statement,
      tests: input.tests,
      constraints: input.constraints.map((c, i) => ({
        id: `c${i + 1}`,
        text: c.text,
        deduction: c.deduction,
      })),
      deadline: input.deadline,
    });
  }

  /**
   * The lab, if the caller may work on its review queue: the lab check first (404), then
   * the role (403).
   * @param {Viewer} user
   * @param {string} labId
   * @returns {Promise<Lab>}
   */
  async getReviewable(user, labId) {
    const lab = await this.getVisible(user, labId);
    assertStaff(user, 'Only TAs and admins open the review queue.');
    return lab;
  }

  /**
   * A page of the lab's mandatory verdicts and sampled passes.
   * @param {Viewer} user
   * @param {string} labId
   * @param {unknown} [cursor]
   * @returns {Promise<{ items: ReviewItem[], nextCursor?: string }>}
   */
  async openReviewQueue(user, labId, cursor) {
    const lab = await this.getReviewable(user, labId);
    const rows =
      (await this.judgeJobsRepository?.findReviewQueue(lab.id)) ?? [];
    const queue = selectReviewRows(lab.id, rows);
    const { items, nextCursor } = paginate(queue, cursor, (row) => row.id);
    return {
      items: items.map((row) => toItem(lab, row)),
      ...(nextCursor ? { nextCursor } : {}),
    };
  }

  /**
   * Publishes the lab once (FAQ-12). A lab that is already published is returned as it is.
   * @param {Lab} lab a lab from `getReviewable`
   * @param {string} key
   */
  async publish(lab, key) {
    if (!this.judgeJobsRepository)
      throw new Error('Publication repository is unavailable');
    const now = this.now();
    return this.judgeJobsRepository.publish(
      lab.id,
      key,
      now,
      (rows, unjudged) => {
        if (now < lab.deadline) {
          throw new ProblemError(
            'lab-still-open',
            `Students can submit until ${lab.deadline.toISOString()}. Publish after that.`,
          );
        }
        if (unjudged > 0) {
          throw new ProblemError(
            'judging-pending',
            `${unjudged} submission(s) are still being judged.`,
          );
        }
        if (selectReviewRows(lab.id, rows).some((row) => !row.decision)) {
          throw new ProblemError(
            'review-pending',
            'Review all selected verdicts before publishing.',
          );
        }
        /** @type {Record<string,number>} */
        const deductions = Object.create(null);
        for (const row of rows) {
          deductions[row.submissionId] =
            (deductions[row.submissionId] ?? 0) +
            Math.round((row.decision?.deduction ?? 0) * 100);
        }
        for (const id of Object.keys(deductions)) deductions[id] /= 100;
        return deductions;
      },
    );
  }

  /**
   * Records a TA decision. Only a decision carries a deduction, always the constraint's own.
   * The repository logs the change with the decision (FAQ-10), see `decisionHistory`.
   * @param {Viewer} user
   * @param {Lab} lab a lab from `getReviewable`
   * @param {string} verdictId
   * @param {{ verdict: 'pass' | 'violation', evidenceLines?: number[] }} input
   * @returns {Promise<ReviewItem>}
   */
  async decide(user, lab, verdictId, input) {
    const row = await this.judgeJobsRepository?.findReviewRow(
      lab.id,
      verdictId,
    );
    if (!row || !this.judgeJobsRepository) {
      throw new ProblemError(
        'verdict-not-found',
        `No verdict "${verdictId}" in lab "${lab.id}".`,
      );
    }
    const lines = row.source.split('\n');
    const evidence = [];
    for (const line of new Set(input.evidenceLines ?? [])) {
      const text = (lines[line - 1] ?? '').replace(/\r$/, '');
      if (line < 1 || text.trim() === '') {
        throw new ProblemError(
          'evidence-not-in-source',
          `Line ${line} is not a non-blank line of the submitted source.`,
        );
      }
      evidence.push({ line, text });
    }
    const constraint = lab.constraints?.find((c) => c.id === row.constraintId);
    /** @type {Decision} */
    const decision = {
      verdict: input.verdict,
      evidence,
      deduction:
        input.verdict === 'violation' ? (constraint?.deduction ?? 0) : 0,
      reviewedBy: user.id,
      reviewedAt: this.now().toISOString(),
    };
    if (!(await this.judgeJobsRepository.saveDecision(row.id, decision))) {
      throw new ProblemError(
        'lab-published',
        'This lab is published. Correct the mark or decide an appeal instead.',
      );
    }
    return toItem(lab, { ...row, decision });
  }

  /**
   * A page of the changes of one verdict's decision, newest first (FAQ-10).
   * @param {Viewer} user
   * @param {string} labId
   * @param {string} verdictId
   * @param {unknown} [cursor]
   */
  async decisionHistory(user, labId, verdictId, cursor) {
    const lab = await this.getReviewable(user, labId);
    // The verdict must be in this lab: the access check above is only about the lab.
    const row = await this.judgeJobsRepository?.findReviewRow(
      lab.id,
      verdictId,
    );
    if (!row || !this.judgeJobsRepository) {
      throw new ProblemError(
        'verdict-not-found',
        `No verdict "${verdictId}" in lab "${lab.id}".`,
      );
    }
    const changes = await this.judgeJobsRepository.findDecisionChanges(row.id);
    return paginate(changes, cursor, (change) => change.id);
  }
}

/**
 * @param {string} labId
 * @param {ReviewRow[]} rows
 */
export function selectReviewRows(labId, rows) {
  const rankedPasses = rows
    .filter((row) => row.proposal.verdict === 'pass')
    .map(({ id }) => ({
      id,
      rank: createHash('sha256').update(`${labId}\0${id}`).digest('hex'),
    }))
    .sort((a, b) => a.rank.localeCompare(b.rank) || a.id.localeCompare(b.id));
  const sample = new Set(
    rankedPasses
      .slice(0, Math.ceil(rankedPasses.length / 10))
      .map(({ id }) => id),
  );
  return rows.filter(
    (row) => row.proposal.verdict !== 'pass' || sample.has(row.id),
  );
}

/**
 * @param {Lab} lab
 * @param {ReviewRow} row
 * @returns {ReviewItem}
 */
function toItem(lab, row) {
  const constraint = lab.constraints?.find((c) => c.id === row.constraintId);
  return {
    ...row,
    constraint: constraint?.text ?? '',
    deduction: constraint?.deduction ?? 0,
  };
}
