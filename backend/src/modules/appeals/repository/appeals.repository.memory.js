/** @typedef {import('./appeals.repository.js').Appeal} Appeal */
/** @typedef {import('./appeals.repository.js').MarkChange} MarkChange */
/** @typedef {import('./appeals.repository.js').PublishedRecord} PublishedRecord */
/** @typedef {import('../../submissions/repository/submissions.repository.js').Submission} Submission */

// shortcut: in-memory store for tests; production uses PostgresAppealsRepository.
export class InMemoryAppealsRepository {
  /**
   * @param {{
   *   labRepository: import('../../labs/repository/labs.repository.js').LabRepository,
   *   submissionRepository: import('../../submissions/repository/submissions.repository.js').SubmissionRepository,
   *   judgeJobsRepository?: import('../../grading/repository/judge-jobs.repository.js').JudgeJobsRepository,
   * }} deps
   */
  constructor({ labRepository, submissionRepository, judgeJobsRepository }) {
    this.labRepository = labRepository;
    this.submissionRepository = submissionRepository;
    this.judgeJobsRepository = judgeJobsRepository;
    /** @type {Map<string, Appeal>} keyed by verdict id, like the unique index */
    this.appeals = new Map();
    /** @type {Map<string, MarkChange[]>} keyed by submission id */
    this.changes = new Map();
  }

  /** @param {string} labId */
  async publishedAt(labId) {
    return this.judgeJobsRepository?.findPublishedAt(labId);
  }

  /** @param {string} submissionId */
  async findPublished(submissionId) {
    const submission = await this.submissionRepository.findById(submissionId);
    if (!submission) return undefined;
    return (await this.#records(submission.labId)).find(
      (record) => record.submissionId === submissionId,
    );
  }

  /** @param {string} labId @param {string} appealId */
  async findByAppeal(labId, appealId) {
    return (await this.#records(labId)).find((record) =>
      record.appeals.some((a) => a.id === appealId),
    );
  }

  /** @param {string} labId @param {'graded' | 'appealed'} only */
  async listPublished(labId, only) {
    return (await this.#records(labId)).filter((record) =>
      only === 'graded' ? record.graded : record.appeals.length > 0,
    );
  }

  /**
   * @param {string} labId
   * @returns {Promise<PublishedRecord[]>}
   */
  async #records(labId) {
    const publishedAt = await this.publishedAt(labId);
    if (!publishedAt || !this.judgeJobsRepository) return [];
    const lab = await this.labRepository.findForUser(labId, {
      id: 'repository',
      role: 'admin',
    });
    const rows = await this.judgeJobsRepository.findReviewQueue(labId);
    const submissions = (
      await this.submissionRepository.listByLab(labId)
    ).filter((s) => s.createdAt <= publishedAt);
    /** @type {Map<string, string>} */
    const last = new Map(submissions.map((s) => [s.studentId, s.id]));
    return submissions.map((s) => {
      const deductions = rows.flatMap((row) =>
        row.submissionId === s.id && row.decision?.verdict === 'violation'
          ? [
              {
                verdictId: row.id,
                constraintId: row.constraintId,
                constraint:
                  lab?.constraints?.find((c) => c.id === row.constraintId)
                    ?.text ?? '',
                deduction: row.decision.deduction,
                evidence: row.decision.evidence,
              },
            ]
          : [],
      );
      return {
        submissionId: s.id,
        labId,
        studentId: s.studentId,
        source: s.source ?? '',
        createdAt: s.createdAt,
        status: s.status,
        accepted: s.accepted ?? null,
        graded: last.get(s.studentId) === s.id,
        publishedAt,
        deductions,
        appeals: deductions.flatMap((d) => this.appeals.get(d.verdictId) ?? []),
        changes: [...(this.changes.get(s.id) ?? [])],
      };
    });
  }

  /**
   * @param {PublishedRecord} _record
   * @param {Appeal} appeal
   */
  async createAppeal(_record, appeal) {
    if (this.appeals.has(appeal.verdictId)) return false;
    this.appeals.set(appeal.verdictId, appeal);
    return true;
  }

  /** @type {import('./appeals.repository.js').AppealsRepository['update']} */
  update = async (submissionId, plan) => {
    const record = await this.findPublished(submissionId);
    if (!record) return undefined;
    const { appeal, change } = plan(record);
    if (appeal) this.appeals.set(appeal.verdictId, appeal);
    if (change) {
      this.changes.set(submissionId, [
        ...(this.changes.get(submissionId) ?? []),
        change,
      ]);
    }
    return this.findPublished(submissionId);
  };
}
