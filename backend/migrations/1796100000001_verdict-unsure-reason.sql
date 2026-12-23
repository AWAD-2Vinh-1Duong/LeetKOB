-- Up Migration

ALTER TABLE verdicts ADD COLUMN unsure_reason TEXT
    CHECK (verdict = 'unsure' OR unsure_reason IS NULL);

-- Down Migration

ALTER TABLE verdicts DROP COLUMN unsure_reason;
