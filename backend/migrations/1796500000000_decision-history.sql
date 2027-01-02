-- Up Migration

-- Append-only log of every change of a TA decision on a verdict (FAQ-10), written in the same
-- transaction as the decision in `verdicts`. For the first decision the old side is the
-- proposal, so `old_verdict` can be 'unsure'. Decisions made before this migration have no row:
-- what they replaced was never stored.
CREATE TABLE decision_changes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    verdict_id VARCHAR(64) NOT NULL REFERENCES verdicts(id) ON DELETE CASCADE,
    old_verdict VARCHAR(16) NOT NULL CHECK (old_verdict IN ('pass', 'violation', 'unsure')),
    old_evidence JSONB NOT NULL,
    new_verdict VARCHAR(16) NOT NULL CHECK (new_verdict IN ('pass', 'violation')),
    new_evidence JSONB NOT NULL,
    changed_by VARCHAR(64) NOT NULL REFERENCES users(id),
    changed_at TIMESTAMPTZ NOT NULL,
    -- FAQ-09: a violation always points at a line.
    CHECK (new_verdict <> 'violation' OR jsonb_array_length(new_evidence) > 0)
);
CREATE INDEX idx_decision_changes_verdict ON decision_changes (verdict_id, id);

-- Down Migration

DROP TABLE decision_changes;
