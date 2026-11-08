-- Technical API-80 counters only. Target and roles come from the guarded executor.
DO $permissions$
DECLARE
    app_role TEXT := current_setting('caferacer.app_role');
    migrator_role TEXT := current_setting('caferacer.migrator_role');
BEGIN
    IF current_database() <> current_setting('caferacer.expected_database') OR current_user <> migrator_role
        OR app_role = migrator_role OR has_schema_privilege(app_role,'public','CREATE')
        OR pg_has_role(app_role,migrator_role,'USAGE') OR pg_has_role(app_role,migrator_role,'SET')
        OR pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid='public.request_rate_limits'::regclass)) <> migrator_role THEN
        RAISE EXCEPTION 'Unexpected request-limit target, ownership or DDL privileges';
    END IF;
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.request_rate_limits FROM PUBLIC, %I',app_role);
    EXECUTE format('REVOKE ALL PRIVILEGES (counter,subject,events) ON TABLE public.request_rate_limits FROM %I',app_role);
    EXECUTE format('GRANT SELECT, INSERT ON TABLE public.request_rate_limits TO %I',app_role);
    EXECUTE format('GRANT UPDATE (events) ON TABLE public.request_rate_limits TO %I',app_role);
END
$permissions$;
