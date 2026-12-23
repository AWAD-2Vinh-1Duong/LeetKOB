/** @typedef {import('../repository/appeals.repository.js').PublishedRecord} PublishedRecord */
/** @typedef {import('../repository/appeals.repository.js').Appeal} Appeal */
/** @typedef {import('../repository/appeals.repository.js').MarkChange} MarkChange */

export const MAX_MARK = 10;
export const APPEAL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * @typedef {Omit<Appeal, 'verdictId'>} AppealView
 * @typedef {import('../repository/appeals.repository.js').Deduction & { active: boolean, appeal: AppealView | null }} DeductionView
 * @typedef {{
 *   publishedAt: string, appealUntil: string, graded: boolean, mark: number,
 *   deductions: DeductionView[], changes: Array<Omit<MarkChange, 'idempotencyKey'>>,
 * }} Result
 */

/** Marks have two decimals; this removes float noise. @param {number} n */
const round = (n) => Math.round(n * 100) / 100;

/** FAQ-11: `max(0, 10 - sum)`. @param {number} sum */
const markAfter = (sum) => round(Math.max(0, MAX_MARK - sum));

/** @param {Array<{ deduction: number }>} deductions */
const sumDeductions = (deductions) =>
  round(deductions.reduce((sum, d) => sum + d.deduction, 0));

/** @param {PublishedRecord} record */
function activeDeductions(record) {
  const accepted = new Set(
    record.appeals
      .filter((a) => a.status === 'accepted')
      .map((a) => a.verdictId),
  );
  return record.deductions.filter((d) => !accepted.has(d.verdictId));
}

/**
 * The mark in force: the last logged change, or the first mark of the publication.
 * @param {PublishedRecord} record
 */
export function currentMark(record) {
  const last = record.changes.at(-1);
  if (last) return last.newMark;
  // FAQ-04: only an Accepted submission starts at 10. No recorded test result is no proof
  // of that, so it starts at 0 too and a TA can correct it.
  if (record.status !== 'judged' || record.accepted !== true) return 0;
  return markAfter(sumDeductions(record.deductions));
}

/**
 * The mark once one deduction is dropped: the current mark plus what that deduction was
 * costing, so an earlier correction by a TA is kept.
 * @param {PublishedRecord} record
 * @param {string} verdictId
 */
export function markWithout(record, verdictId) {
  const active = activeDeductions(record);
  const rest = active.filter((d) => d.verdictId !== verdictId);
  const gain =
    markAfter(sumDeductions(rest)) - markAfter(sumDeductions(active));
  return round(Math.min(MAX_MARK, currentMark(record) + gain));
}

/** The sum of the deductions still in force. @param {PublishedRecord} record */
export const activeDeduction = (record) =>
  sumDeductions(activeDeductions(record));

/** @param {PublishedRecord} record */
export const appealUntil = (record) =>
  new Date(new Date(record.publishedAt).getTime() + APPEAL_WINDOW_MS);

/** @param {Appeal} appeal @returns {AppealView} */
export function toAppealView(appeal) {
  const view = /** @type {Partial<Appeal>} */ ({ ...appeal });
  delete view.verdictId;
  return /** @type {AppealView} */ (view);
}

/**
 * What a student may see of a published submission (FAQ-08). It is built from the
 * confirmed deductions alone, field by field, so the source or a new column cannot leak.
 * @param {PublishedRecord} record
 * @returns {Result}
 */
export function toResult(record) {
  const active = new Set(activeDeductions(record));
  return {
    publishedAt: record.publishedAt,
    appealUntil: appealUntil(record).toISOString(),
    graded: record.graded,
    mark: currentMark(record),
    deductions: record.deductions.map((d) => {
      const appeal = record.appeals.find((a) => a.verdictId === d.verdictId);
      return {
        verdictId: d.verdictId,
        constraintId: d.constraintId,
        constraint: d.constraint,
        deduction: d.deduction,
        evidence: d.evidence,
        active: active.has(d),
        appeal: appeal ? toAppealView(appeal) : null,
      };
    }),
    changes: record.changes.map((c) => ({
      kind: c.kind,
      oldMark: c.oldMark,
      newMark: c.newMark,
      reason: c.reason,
      changedBy: c.changedBy,
      changedAt: c.changedAt,
    })),
  };
}
