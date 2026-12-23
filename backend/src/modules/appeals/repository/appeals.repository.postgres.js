/** @typedef {import('./appeals.repository.js').Appeal} Appeal */
/** @typedef {import('./appeals.repository.js').PublishedRecord} PublishedRecord */

// The student's last submission that is part of the publication `p`.
const GRADED = `NOT EXISTS (
  SELECT 1 FROM submissions later
  WHERE later.lab_id = s.lab_id AND later.student_id = s.student_id
    AND later.created_at <= p.published_at
    AND (later.created_at, later.id) > (s.created_at, s.id)
)`;

// One row per submission of a published lab, its lists built as JSON.
const RECORD_SELECT = `
  SELECT s.id AS "submissionId", s.lab_id AS "labId", s.student_id AS "studentId",
         s.source, s.created_at AS "createdAt", s.status, s.accepted,
         p.published_at AS "publishedAt",
         ${GRADED} AS graded,
         (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                   'verdictId', v.id, 'constraintId', v.constraint_id,
                   'constraint', COALESCE((
                     SELECT c ->> 'text' FROM jsonb_array_elements(l.constraints) c
                     WHERE c ->> 'id' = v.constraint_id LIMIT 1), ''),
                   'deduction', v.deduction,
                   'evidence', COALESCE(v.decision_evidence, '[]'::jsonb)
                 ) ORDER BY v.constraint_id), '[]'::jsonb)
          FROM verdicts v
          WHERE v.submission_id = s.id AND v.decision = 'violation') AS deductions,
         (SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.created_at, a.id), '[]'::jsonb)
          FROM appeals a WHERE a.submission_id = s.id) AS appeals,
         (SELECT COALESCE(jsonb_agg(to_jsonb(m) ORDER BY m.id), '[]'::jsonb)
          FROM mark_changes m WHERE m.submission_id = s.id) AS changes
  FROM submissions s
  JOIN labs l ON l.id = s.lab_id
  JOIN LATERAL (
    SELECT published_at FROM lab_publications
    WHERE lab_id = s.lab_id ORDER BY id DESC LIMIT 1
  ) p ON s.created_at <= p.published_at`;

/** @param {string | Date} value */
const iso = (value) => new Date(value).toISOString();

/**
 * @param {Record<string, any>} row
 * @returns {PublishedRecord}
 */
function mapRecord(row) {
  return {
    submissionId: row.submissionId,
    labId: row.labId,
    studentId: row.studentId,
    source: row.source,
    createdAt: iso(row.createdAt),
    status: row.status,
    accepted: row.accepted,
    graded: row.graded,
    publishedAt: iso(row.publishedAt),
    deductions: row.deductions,
    appeals: row.appeals.map((/** @type {Record<string, any>} */ a) => ({
      id: a.id,
      verdictId: a.verdict_id,
      status: a.status,
      reason: a.reason,
      createdAt: iso(a.created_at),
      decidedBy: a.decided_by,
      decidedAt: a.decided_at && iso(a.decided_at),
      decisionReason: a.decision_reason,
    })),
    changes: row.changes.map((/** @type {Record<string, any>} */ m) => ({
      kind: m.kind,
      oldMark: m.old_mark,
      newMark: m.new_mark,
      reason: m.reason,
      changedBy: m.changed_by,
      changedAt: iso(m.changed_at),
      idempotencyKey: m.idempotency_key,
    })),
  };
}

export class PostgresAppealsRepository {
  /** @param {{ pool: import('pg').Pool }} deps */
  constructor({ pool }) {
    this.pool = pool;
  }

  /**
   * @param {string} labId
   * @returns {Promise<string | undefined>}
   */
  async publishedAt(labId) {
    const { rows } = await this.pool.query(
      'SELECT published_at FROM lab_publications WHERE lab_id = $1 ORDER BY id DESC LIMIT 1',
      [labId],
    );
    return rows[0] && iso(rows[0].published_at);
  }

  /**
   * @param {string} submissionId
   * @returns {Promise<PublishedRecord | undefined>}
   */
  async findPublished(submissionId) {
    const { rows } = await this.pool.query(`${RECORD_SELECT} WHERE s.id = $1`, [
      submissionId,
    ]);
    return rows[0] && mapRecord(rows[0]);
  }

  /**
   * @param {string} labId
   * @param {string} appealId
   * @returns {Promise<PublishedRecord | undefined>}
   */
  async findByAppeal(labId, appealId) {
    const { rows } = await this.pool.query(
      `${RECORD_SELECT}
       WHERE s.id = (SELECT submission_id FROM appeals WHERE id = $1 AND lab_id = $2)`,
      [appealId, labId],
    );
    return rows[0] && mapRecord(rows[0]);
  }

  /**
   * @param {string} labId
   * @param {'graded' | 'appealed'} only
   * @returns {Promise<PublishedRecord[]>}
   */
  async listPublished(labId, only) {
    const filter =
      only === 'graded'
        ? GRADED
        : 'EXISTS (SELECT 1 FROM appeals WHERE submission_id = s.id)';
    const { rows } = await this.pool.query(
      `${RECORD_SELECT} WHERE s.lab_id = $1 AND ${filter} ORDER BY s.created_at, s.id`,
      [labId],
    );
    return rows.map(mapRecord);
  }

  /**
   * @param {PublishedRecord} record
   * @param {Appeal} appeal
   * @returns {Promise<boolean>}
   */
  async createAppeal(record, appeal) {
    const { rowCount } = await this.pool.query(
      `INSERT INTO appeals (id, lab_id, submission_id, student_id, verdict_id, reason, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (verdict_id) DO NOTHING`,
      [
        appeal.id,
        record.labId,
        record.submissionId,
        record.studentId,
        appeal.verdictId,
        appeal.reason,
        appeal.createdAt,
      ],
    );
    return rowCount === 1;
  }

  /** @type {import('./appeals.repository.js').AppealsRepository['update']} */
  update = async (submissionId, plan) => {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Two TAs deciding at once wait here, so the second reads what the first stored.
      await client.query(
        'SELECT id FROM submissions WHERE id = $1 FOR UPDATE',
        [submissionId],
      );
      const read = async () =>
        (await client.query(`${RECORD_SELECT} WHERE s.id = $1`, [submissionId]))
          .rows[0];
      const row = await read();
      if (!row) {
        await client.query('ROLLBACK');
        return undefined;
      }
      const { appeal, change } = plan(mapRecord(row));
      if (appeal) {
        await client.query(
          `UPDATE appeals
           SET status = $2, decided_by = $3, decided_at = $4, decision_reason = $5
           WHERE id = $1`,
          [
            appeal.id,
            appeal.status,
            appeal.decidedBy,
            appeal.decidedAt,
            appeal.decisionReason,
          ],
        );
      }
      if (change) {
        await client.query(
          `INSERT INTO mark_changes
             (submission_id, kind, old_mark, new_mark, reason, changed_by, changed_at, idempotency_key)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            submissionId,
            change.kind,
            change.oldMark,
            change.newMark,
            change.reason,
            change.changedBy,
            change.changedAt,
            change.idempotencyKey ?? null,
          ],
        );
      }
      const updated = mapRecord(await read());
      await client.query('COMMIT');
      return updated;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  };
}
