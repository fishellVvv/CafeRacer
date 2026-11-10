-- Extend technical rate limits for API-131; keep registration/login limits unchanged.
-- migrate:up
ALTER TABLE public.request_rate_limits DROP CONSTRAINT request_rate_limits_counter_ck;
ALTER TABLE public.request_rate_limits ADD CONSTRAINT request_rate_limits_counter_ck CHECK (counter IN (
    'registration_success_ip', 'registration_failure_ip', 'login_failure_ip', 'login_failure_email',
    'recipient_lookup_ip', 'recipient_lookup_actor'
));
ALTER TABLE public.request_rate_limits DROP CONSTRAINT request_rate_limits_events_ck;
ALTER TABLE public.request_rate_limits ADD CONSTRAINT request_rate_limits_events_ck CHECK (
    COALESCE(array_ndims(events), 1) = 1 AND COALESCE(array_lower(events, 1), 1) = 1
    AND array_position(events, NULL) IS NULL
    AND cardinality(events) <= CASE counter
        WHEN 'registration_success_ip' THEN 20 WHEN 'login_failure_ip' THEN 30
        WHEN 'recipient_lookup_ip' THEN 30 WHEN 'recipient_lookup_actor' THEN 20 ELSE 10 END
);

-- migrate:down
DELETE FROM public.request_rate_limits WHERE counter IN ('recipient_lookup_ip', 'recipient_lookup_actor');
ALTER TABLE public.request_rate_limits DROP CONSTRAINT request_rate_limits_counter_ck;
ALTER TABLE public.request_rate_limits ADD CONSTRAINT request_rate_limits_counter_ck CHECK (counter IN (
    'registration_success_ip', 'registration_failure_ip', 'login_failure_ip', 'login_failure_email'
));
ALTER TABLE public.request_rate_limits DROP CONSTRAINT request_rate_limits_events_ck;
ALTER TABLE public.request_rate_limits ADD CONSTRAINT request_rate_limits_events_ck CHECK (
    COALESCE(array_ndims(events), 1) = 1 AND COALESCE(array_lower(events, 1), 1) = 1
    AND array_position(events, NULL) IS NULL
    AND cardinality(events) <= CASE counter
        WHEN 'registration_success_ip' THEN 20 WHEN 'login_failure_ip' THEN 30 ELSE 10 END
);
