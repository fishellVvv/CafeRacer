-- Technical sessions only; the 23 functional tables remain unchanged.
-- Compatible with connect-pg-simple 10; DDL is managed exclusively by Dbmate.
-- migrate:up
CREATE TABLE public.http_sessions (
    sid VARCHAR CONSTRAINT http_sessions_sid_nn NOT NULL,
    sess JSON CONSTRAINT http_sessions_sess_nn NOT NULL,
    expire TIMESTAMP(6) WITHOUT TIME ZONE CONSTRAINT http_sessions_expire_nn NOT NULL,
    CONSTRAINT http_sessions_pkey PRIMARY KEY (sid)
);
CREATE INDEX http_sessions_expire_idx ON public.http_sessions USING btree (expire);

-- migrate:down
DROP TABLE public.http_sessions;
