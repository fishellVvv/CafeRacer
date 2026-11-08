-- Technical table only. Caller supplies a transaction and the same target/role GUCs
-- as app-privileges.sql; functional permissions remain unchanged.
DO $permissions$
DECLARE
    expected_database TEXT := current_setting('caferacer.expected_database');
    migrator_role TEXT := current_setting('caferacer.migrator_role');
    app_role TEXT := current_setting('caferacer.app_role');
BEGIN
    IF current_database() <> expected_database OR current_user <> migrator_role
        OR app_role = migrator_role THEN
        RAISE EXCEPTION 'Unexpected database or migration role';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=app_role
        AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolbypassrls) THEN
        RAISE EXCEPTION 'Application role is missing or has excessive global attributes';
    END IF;
    IF pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid='public.http_sessions'::regclass)) <> migrator_role
        OR pg_has_role(app_role,migrator_role,'USAGE') OR pg_has_role(app_role,migrator_role,'SET')
        OR has_schema_privilege(app_role,'public','CREATE')
        OR has_database_privilege(app_role,current_database(),'CREATE') THEN
        RAISE EXCEPTION 'Session table ownership and DDL rights must remain separate';
    END IF;
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.http_sessions FROM PUBLIC, %I',app_role);
    EXECUTE format('REVOKE ALL PRIVILEGES (sid,sess,expire) ON TABLE public.http_sessions FROM %I',app_role);
    EXECUTE format('GRANT SELECT ON TABLE public.http_sessions TO %I',app_role);
    EXECUTE format('GRANT INSERT (sid,sess,expire), UPDATE (sess,expire) ON TABLE public.http_sessions TO %I',app_role);
    EXECUTE format('GRANT DELETE ON TABLE public.http_sessions TO %I',app_role);
END
$permissions$;
