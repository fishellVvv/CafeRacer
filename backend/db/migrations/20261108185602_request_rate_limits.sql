-- Sliding-window security counters; no changes to functional tables or sessions.
-- migrate:up
CREATE TABLE public.request_rate_limits (
    counter TEXT CONSTRAINT request_rate_limits_counter_nn NOT NULL,
    subject BYTEA CONSTRAINT request_rate_limits_subject_nn NOT NULL,
    events TIMESTAMPTZ[] DEFAULT ARRAY[]::TIMESTAMPTZ[] CONSTRAINT request_rate_limits_events_nn NOT NULL,
    CONSTRAINT request_rate_limits_pkey PRIMARY KEY (counter, subject),
    CONSTRAINT request_rate_limits_counter_ck CHECK (counter IN (
        'registration_success_ip', 'registration_failure_ip', 'login_failure_ip', 'login_failure_email'
    )),
    CONSTRAINT request_rate_limits_subject_ck CHECK (octet_length(subject) = 32),
    CONSTRAINT request_rate_limits_events_ck CHECK (
        COALESCE(array_ndims(events), 1) = 1 AND COALESCE(array_lower(events, 1), 1) = 1
        AND array_position(events, NULL) IS NULL
        AND cardinality(events) <= CASE counter
            WHEN 'registration_success_ip' THEN 20 WHEN 'login_failure_ip' THEN 30 ELSE 10 END
    )
);

-- migrate:down
DROP TABLE public.request_rate_limits;
