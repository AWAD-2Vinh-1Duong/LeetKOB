-- Up Migration

-- Whether every test passed. NULL: no test result was recorded.
ALTER TABLE submissions ADD COLUMN accepted BOOLEAN;

-- The judge writes one verdict per constraint of an Accepted submission and none otherwise,
-- so older rows can be told apart when the lab has constraints.
UPDATE submissions s
SET accepted = EXISTS (SELECT 1 FROM verdicts v WHERE v.submission_id = s.id)
FROM labs l
WHERE l.id = s.lab_id AND s.status = 'judged' AND jsonb_array_length(l.constraints) > 0;

CREATE TABLE appeals (
    id VARCHAR(64) PRIMARY KEY,
    lab_id VARCHAR(64) NOT NULL REFERENCES labs(id) ON DELETE CASCADE,
    submission_id VARCHAR(64) NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- FAQ-14: a deduction can be appealed once.
    verdict_id VARCHAR(64) NOT NULL UNIQUE REFERENCES verdicts(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (btrim(reason) <> ''),
    status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
    decided_by VARCHAR(64) REFERENCES users(id),
    decided_at TIMESTAMPTZ,
    decision_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL,
    -- FAQ-13: a decision always has an author, a time and a reason.
    CHECK (
        (status = 'pending' AND decided_by IS NULL AND decided_at IS NULL AND decision_reason IS NULL)
        OR (status <> 'pending' AND decided_by IS NOT NULL AND decided_at IS NOT NULL
            AND decision_reason IS NOT NULL AND btrim(decision_reason) <> '')
    )
);
CREATE INDEX idx_appeals_lab ON appeals (lab_id, created_at);
CREATE INDEX idx_appeals_submission ON appeals (submission_id);

-- Append-only log of every change of a published mark (FAQ-12).
CREATE TABLE mark_changes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    submission_id VARCHAR(64) NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    kind VARCHAR(16) NOT NULL CHECK (kind IN ('appeal', 'correction')),
    old_mark NUMERIC(4, 2) NOT NULL CHECK (old_mark BETWEEN 0 AND 10),
    new_mark NUMERIC(4, 2) NOT NULL CHECK (new_mark BETWEEN 0 AND 10),
    reason TEXT NOT NULL CHECK (btrim(reason) <> ''),
    changed_by VARCHAR(64) NOT NULL REFERENCES users(id),
    changed_at TIMESTAMPTZ NOT NULL,
    -- A retried correction finds its own row instead of overwriting a later mark.
    idempotency_key VARCHAR(255),
    UNIQUE (submission_id, idempotency_key)
);
CREATE INDEX idx_mark_changes_submission ON mark_changes (submission_id, id);

-- The worker looks for jobs whose worker died (judge-jobs.repository.postgres.js).
CREATE INDEX idx_judge_jobs_running ON judge_jobs (locked_at) WHERE status = 'running';

-- GET /submissions/{id}/events: the API and the worker are separate processes, so the
-- database tells the API that something a student can see has changed. The payload is only
-- an id ("s:<submission>" or "l:<lab>"); the API reads the row again with its access rules.
CREATE FUNCTION notify_submission_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    PERFORM pg_notify('submission_events', TG_ARGV[0] || (to_jsonb(NEW) ->> TG_ARGV[1]));
    RETURN NULL;
END $$;

CREATE TRIGGER trg_submissions_event AFTER UPDATE OF status ON submissions
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION notify_submission_event('s:', 'id');
CREATE TRIGGER trg_publications_event AFTER INSERT ON lab_publications
    FOR EACH ROW EXECUTE FUNCTION notify_submission_event('l:', 'lab_id');
CREATE TRIGGER trg_appeals_event AFTER INSERT OR UPDATE ON appeals
    FOR EACH ROW EXECUTE FUNCTION notify_submission_event('s:', 'submission_id');
CREATE TRIGGER trg_mark_changes_event AFTER INSERT ON mark_changes
    FOR EACH ROW EXECUTE FUNCTION notify_submission_event('s:', 'submission_id');

-- Down Migration

DROP INDEX idx_judge_jobs_running;
DROP TABLE mark_changes;
DROP TABLE appeals;
DROP TRIGGER trg_publications_event ON lab_publications;
DROP TRIGGER trg_submissions_event ON submissions;
DROP FUNCTION notify_submission_event();
ALTER TABLE submissions DROP COLUMN accepted;
