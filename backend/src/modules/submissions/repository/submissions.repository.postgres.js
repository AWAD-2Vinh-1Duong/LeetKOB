import { randomUUID } from 'node:crypto';

/** @typedef {import('./submissions.repository.js').Submission} Submission */

const COLUMNS = `id, lab_id AS "labId", student_id AS "studentId", language, status, accepted,
  created_at AS "createdAt", idempotency_key AS "idempotencyKey", fingerprint`;

/**
 * @param {Record<string, any>} row
 * @returns {Submission}
 */
function mapRow(row) {
  return {
    id: String(row.id),
    labId: String(row.labId),
    studentId: String(row.studentId),
    language: row.language,
    status: row.status,
    accepted: row.accepted,
    createdAt: new Date(row.createdAt).toISOString(),
    idempotencyKey: String(row.idempotencyKey),
    fingerprint: String(row.fingerprint),
  };
}

export class PostgresSubmissionRepository {
  /** @param {{ pool: import('pg').Pool }} deps */
  constructor({ pool }) {
    this.pool = pool;
  }

  /**
   * @param {string} id
   * @returns {Promise<Submission | undefined>}
   */
  async findById(id) {
    const res = await this.pool.query(
      `SELECT ${COLUMNS}
       FROM submissions WHERE id = $1`,
      [id],
    );
    if (res.rows.length === 0) return undefined;
    return mapRow(res.rows[0]);
  }

  /**
   * @param {string} studentId
   * @param {string} labId
   * @param {string} idempotencyKey
   * @returns {Promise<Submission | undefined>}
   */
  async findByIdempotencyKey(studentId, labId, idempotencyKey) {
    const res = await this.pool.query(
      `SELECT ${COLUMNS}
       FROM submissions
       WHERE student_id = $1 AND lab_id = $2 AND idempotency_key = $3`,
      [studentId, labId, idempotencyKey],
    );
    if (res.rows.length === 0) return undefined;
    return mapRow(res.rows[0]);
  }

  /**
   * @param {string} labId
   * @param {string} [studentId]
   * @returns {Promise<Submission[]>}
   */
  async listByLab(labId, studentId) {
    const res = await this.pool.query(
      `SELECT ${COLUMNS} FROM submissions
       WHERE lab_id = $1 AND ($2::varchar IS NULL OR student_id = $2)
       ORDER BY created_at, id`,
      [labId, studentId ?? null],
    );
    return res.rows.map(mapRow);
  }

  /**
   * Inserts unless the idempotency scope is taken; atomically enqueues a judge_jobs row
   * in the same PostgreSQL transaction when a new submission is created.
   * @param {Submission} submission
   * @param {{ requestId?: string | null, traceparent?: string | null }} [trace]
   * @returns {Promise<{ submission: Submission, created: boolean } | null>}
   */
  async insertIfAbsent(submission, trace = {}) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Publishing holds this row FOR UPDATE. So either this insert commits first and
      // publishing sees an unjudged submission, or the publication is visible here.
      await client.query('SELECT id FROM labs WHERE id = $1 FOR SHARE', [
        submission.labId,
      ]);
      const published = await client.query(
        'SELECT 1 FROM lab_publications WHERE lab_id = $1 LIMIT 1',
        [submission.labId],
      );
      if (published.rows.length > 0) {
        await client.query('COMMIT');
        return null;
      }
      const res = await client.query(
        `INSERT INTO submissions (id, lab_id, student_id, language, source, status, idempotency_key, fingerprint, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (student_id, lab_id, idempotency_key) DO NOTHING
         RETURNING ${COLUMNS}`,
        [
          submission.id,
          submission.labId,
          submission.studentId,
          submission.language,
          submission.source ?? '',
          submission.status,
          submission.idempotencyKey,
          submission.fingerprint,
          submission.createdAt,
        ],
      );

      if (res.rows.length > 0) {
        const row = res.rows[0];
        await client.query(
          `INSERT INTO judge_jobs (id, submission_id, status, created_at, updated_at, request_id, traceparent)
           VALUES ($1, $2, 'queued', $3, $3, $4, $5)`,
          [
            randomUUID(),
            row.id,
            submission.createdAt,
            trace.requestId ?? null,
            trace.traceparent ?? null,
          ],
        );
        await client.query('COMMIT');
        return {
          submission: mapRow(row),
          created: true,
        };
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const existing = await this.findByIdempotencyKey(
      submission.studentId,
      submission.labId,
      submission.idempotencyKey,
    );
    if (!existing) {
      throw new Error('Concurrent modification failed to resolve submission');
    }
    return { submission: existing, created: false };
  }
}
