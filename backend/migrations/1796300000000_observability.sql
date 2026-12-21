-- Up Migration

ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('admin', 'ta', 'student', 'observer'));

ALTER TABLE judge_jobs
    ADD COLUMN request_id VARCHAR(255),
    ADD COLUMN traceparent VARCHAR(128);

CREATE TABLE obs_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    time TIMESTAMPTZ NOT NULL,
    level VARCHAR(16) NOT NULL CHECK (level IN ('debug', 'info', 'warn', 'error')),
    service VARCHAR(32) NOT NULL,
    event VARCHAR(64) NOT NULL,
    message TEXT NOT NULL,
    submission_id VARCHAR(64),
    request_id VARCHAR(255),
    trace_id VARCHAR(64),
    fields JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX idx_obs_logs_submission ON obs_logs (submission_id, time DESC);
CREATE INDEX idx_obs_logs_request ON obs_logs (request_id, time DESC);
CREATE INDEX idx_obs_logs_trace ON obs_logs (trace_id, time DESC);
CREATE INDEX idx_obs_logs_time ON obs_logs (time DESC);

CREATE TABLE obs_spans (
    id VARCHAR(64) PRIMARY KEY,
    trace_id VARCHAR(64) NOT NULL,
    parent_span_id VARCHAR(64),
    name VARCHAR(64) NOT NULL,
    service VARCHAR(32) NOT NULL,
    submission_id VARCHAR(64),
    request_id VARCHAR(255),
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ NOT NULL,
    duration_ms DOUBLE PRECISION NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'ok',
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX idx_obs_spans_trace ON obs_spans (trace_id, started_at);
CREATE INDEX idx_obs_spans_submission ON obs_spans (submission_id, started_at);
CREATE INDEX idx_obs_spans_name_time ON obs_spans (name, started_at DESC);

CREATE TABLE obs_alerts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rule VARCHAR(64) NOT NULL,
    fired_at TIMESTAMPTZ NOT NULL,
    value DOUBLE PRECISION NOT NULL,
    threshold DOUBLE PRECISION NOT NULL,
    message TEXT NOT NULL
);
CREATE INDEX idx_obs_alerts_rule_time ON obs_alerts (rule, fired_at DESC);

-- Down Migration

DROP TABLE obs_alerts;
DROP TABLE obs_spans;
DROP TABLE obs_logs;

ALTER TABLE judge_jobs
    DROP COLUMN traceparent,
    DROP COLUMN request_id;

DELETE FROM users WHERE role = 'observer';
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('admin', 'ta', 'student'));
