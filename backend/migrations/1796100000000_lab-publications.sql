-- Up Migration

CREATE TABLE lab_publications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lab_id VARCHAR(64) NOT NULL REFERENCES labs(id) ON DELETE CASCADE,
    idempotency_key VARCHAR(255) NOT NULL,
    published_at TIMESTAMPTZ NOT NULL,
    deductions JSONB NOT NULL CHECK (jsonb_typeof(deductions) = 'object'),
    UNIQUE (lab_id, idempotency_key)
);

CREATE INDEX idx_lab_publications_latest ON lab_publications (lab_id, id DESC);

-- Down Migration

DROP TABLE lab_publications;
