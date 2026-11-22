-- CafeRacer I00.2: database-local ACL policy, separate from structural migrations.
-- Caller must BEGIN, set caferacer.expected_database, caferacer.migrator_role and
-- caferacer.app_role with set_config(..., true), execute this file, then COMMIT.
-- Example launcher (test only): node backend/db/security/app-privileges.mjs apply
-- No credentials, role creation, default grants, schema changes or business data.
-- Other environments must supply their own explicit target and existing roles.
DO $permissions$
DECLARE
    expected_database TEXT := current_setting('caferacer.expected_database');
    migrator_role TEXT := current_setting('caferacer.migrator_role');
    app_role TEXT := current_setting('caferacer.app_role');
    policy RECORD;
    column_object RECORD;
    sequence_object RECORD;
    all_columns TEXT;
    insert_columns TEXT;
    update_columns TEXT;
    table_oid OID;
    functional_tables TEXT[] := ARRAY[
        'establishments', 'service_types', 'files', 'merchandise_products', 'users',
        'memberships', 'membership_requests', 'membership_periods',
        'establishment_services', 'credit_accounts', 'routes', 'route_points',
        'events', 'organized_rides', 'parking_blocks', 'reservations',
        'credit_movements', 'operation_records', 'establishment_images',
        'route_images', 'event_images', 'organized_ride_images',
        'merchandise_product_images'
    ];
BEGIN
    IF current_database() <> expected_database OR current_user <> migrator_role
        OR app_role = migrator_role THEN
        RAISE EXCEPTION 'Unexpected database or migration role';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = app_role
        AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolbypassrls) THEN
        RAISE EXCEPTION 'Application role is missing or has excessive global attributes';
    END IF;
    IF has_database_privilege(app_role, current_database(), 'CREATE')
        OR has_schema_privilege(app_role, 'public', 'CREATE') THEN
        RAISE EXCEPTION 'Provisioning must first remove effective application CREATE privileges';
    END IF;
    IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
        AND c.relname = ANY(functional_tables)) <> 23
        OR (SELECT count(*) FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = ANY(functional_tables)
            AND a.attnum > 0 AND NOT a.attisdropped) <> (CASE
                WHEN EXISTS (SELECT 1 FROM public.schema_migrations WHERE version = '20261122000000') THEN 210
                ELSE 206
            END) THEN
        RAISE EXCEPTION 'Expected functional schema is missing or has changed';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.schema_migrations WHERE version = '20261105195930') THEN
        RAISE EXCEPTION 'Initial migration is not registered';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = ANY(functional_tables || ARRAY['schema_migrations'])
        AND (pg_get_userbyid(c.relowner) <> migrator_role
            OR pg_has_role(app_role, c.relowner, 'USAGE')
            OR pg_has_role(app_role, c.relowner, 'SET'))) THEN
        RAISE EXCEPTION 'Object ownership is not separated from the application';
    END IF;

    EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I', expected_database, app_role);
    EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', app_role);

    -- SELECT on every functional table: public/private projections and backend checks.
    -- INSERT on every functional table except the read-only service-type catalogue.
    -- INSERT excludes identity columns: no application-supplied PK, even with OVERRIDING.
    -- UPDATE is column-scoped. Owners, historical references and PKs stay immutable.
    -- State-dependent rules and end-user authorization remain in backend transactions.
    FOR policy IN SELECT * FROM (VALUES
        -- API-147/148/152/154-156; R05/CU-23.
        ('establishments', TRUE, ARRAY['est_trade_name','est_address','est_active','est_description',
            'est_latitude','est_longitude','est_opening_hours','est_contact_phone',
            'est_contact_email','est_operational_notices'], FALSE),
        -- API-149: no application maintenance of the initial catalogue.
        ('service_types', FALSE, ARRAY[]::TEXT[], FALSE),
        -- API-262/271-273; model 5.4.14: replacement inserts a new file.
        -- DELETE supports technical cleanup only; age >=24h, legitimacy and lack of
        -- use must be revalidated by the backend. ACLs do not prove those conditions.
        ('files', TRUE, ARRAY[]::TEXT[], TRUE),
        -- API-247/252-256; R11/CU-28.
        ('merchandise_products', TRUE, ARRAY['mpr_publication_status','mpr_name','mpr_description',
            'mpr_category','mpr_price_eur','mpr_sizes_description','mpr_colours_description',
            'mpr_features_description'], FALSE),
        -- API-58/63-66/71-74; R01/R02/CU-24: no physical account deletion.
        ('users', TRUE, ARRAY['usr_name','usr_last_name','usr_phone','usr_email','usr_password_hash',
            'usr_active','usr_administrative_role','usr_est_managed_id'], FALSE),
        -- API-103-121; R03/CU-09/CU-25: preserve membership identity and periods.
        ('memberships', TRUE, ARRAY[]::TEXT[], FALSE),
        ('membership_requests', TRUE, ARRAY['mrq_plan','mrq_status','mrq_confirmed_at',
            'mrq_usr_confirmed_by_id','mrq_conditions_version','mrq_accepted_version',
            'mrq_conditions_updated_at','mrq_accepted_at','mrq_reference_date','mrq_plan_months',
            'mrq_plan_price_eur','mrq_monthly_price_eur','mrq_end_date',
            'mrq_estimated_amount_eur','mrq_confirmed_amount_eur'], FALSE),
        ('membership_periods', TRUE, ARRAY[]::TEXT[], FALSE),
        -- API-150/153: configure or change availability; never move/delete a service.
        ('establishment_services', TRUE, ARRAY['esv_stp_id','esv_name','esv_description','esv_available'], FALSE),
        -- API-122-139; model 5.4.2-5: account ownership never changes.
        ('credit_accounts', TRUE, ARRAY['cac_balance'], FALSE),
        -- API-168-181; CU-27: origin is preserved; publication clears local responsibility.
        ('routes', TRUE, ARRAY['rte_name','rte_difficulty','rte_route_type','rte_publication_status',
            'rte_short_description','rte_full_description','rte_geographic_area','rte_estimated_duration',
            'rte_approximate_distance','rte_offroad_percentage','rte_est_responsible_id','rte_fil_gpx_id'], FALSE),
        -- API-169/170: retain existing point identities; remove omitted points, no reparenting.
        ('route_points', TRUE, ARRAY['rpt_sort_order','rpt_point_role','rpt_est_id','rpt_name',
            'rpt_latitude','rpt_longitude'], TRUE),
        -- API-190-204: includes authorized reassignment; cancellation is not deletion.
        ('events', TRUE, ARRAY['evt_est_id','evt_title','evt_description','evt_starts_at',
            'evt_expected_end_at','evt_access_mode','evt_publication_status','evt_cancelled',
            'evt_capacity','evt_credit_cost','evt_registration_starts_at','evt_registration_ends_at'], FALSE),
        ('organized_rides', TRUE, ARRAY['ord_est_id','ord_rte_id','ord_title','ord_meeting_point',
            'ord_starts_at','ord_expected_end_at','ord_capacity','ord_credit_cost',
            'ord_registration_starts_at','ord_registration_ends_at','ord_publication_status',
            'ord_cancelled','ord_description','ord_participation_conditions'], FALSE),
        -- API-208-218: no reactivation or edits after cancellation; enforced by service.
        ('parking_blocks', TRUE, ARRAY['pbl_est_id','pbl_starts_at','pbl_ends_at',
            'pbl_capacity','pbl_credit_cost','pbl_cancelled'], FALSE),
        -- API-223-240: only cancellation fields change; confirmed facts stay historical.
        ('reservations', TRUE, ARRAY['rsv_status','rsv_cancelled_at','rsv_cancellation_origin',
            'rsv_usr_cancelled_by_id','rsv_cancellation_reason'], FALSE),
        -- Model 5.4.13; API-122-139/277-282; R04/R12: append and read, never edit/delete.
        ('credit_movements', TRUE, ARRAY[]::TEXT[], FALSE),
        ('operation_records', TRUE, ARRAY[]::TEXT[], FALSE),
        -- API-265-272: replace links, reorder, change primary; content/file identities
        -- change through explicit unlink/insert, not by moving an existing link.
        ('establishment_images', TRUE, ARRAY['esi_is_primary','esi_sort_order'], TRUE),
        ('route_images', TRUE, ARRAY['rti_is_primary','rti_sort_order'], TRUE),
        ('event_images', TRUE, ARRAY['evi_is_primary','evi_sort_order'], TRUE),
        ('organized_ride_images', TRUE, ARRAY['ori_is_primary','ori_sort_order'], TRUE),
        ('merchandise_product_images', TRUE, ARRAY['mpi_is_primary','mpi_sort_order'], TRUE)
    ) AS matrix(table_name, can_insert, editable_columns, can_delete)
    LOOP
        table_oid := to_regclass(format('public.%I', policy.table_name));
        SELECT string_agg(format('%I', a.attname), ', ' ORDER BY a.attnum),
            string_agg(format('%I', a.attname), ', ' ORDER BY a.attnum) FILTER (WHERE a.attidentity = '')
        INTO all_columns, insert_columns FROM pg_attribute a
        WHERE a.attrelid = table_oid AND a.attnum > 0 AND NOT a.attisdropped;
        -- Table-level REVOKE alone would leave old column-level grants intact.
        EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM %I', policy.table_name, app_role);
        EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE public.%I FROM %I', all_columns, policy.table_name, app_role);
        EXECUTE format('GRANT SELECT ON TABLE public.%I TO %I', policy.table_name, app_role);
        IF policy.can_insert THEN
            EXECUTE format('GRANT INSERT (%s) ON TABLE public.%I TO %I', insert_columns, policy.table_name, app_role);
        END IF;
        IF cardinality(policy.editable_columns) > 0 THEN
            SELECT string_agg(format('%I', col), ', ') INTO update_columns
                FROM unnest(policy.editable_columns) AS col;
            EXECUTE format('GRANT UPDATE (%s) ON TABLE public.%I TO %I', update_columns, policy.table_name, app_role);
        END IF;
        IF policy.can_delete THEN
            EXECUTE format('GRANT DELETE ON TABLE public.%I TO %I', policy.table_name, app_role);
        END IF;
        -- Fail atomically if PUBLIC/inherited grants defeat this explicit policy.
        FOR column_object IN SELECT attnum, attname, attidentity FROM pg_attribute
            WHERE attrelid = table_oid AND attnum > 0 AND NOT attisdropped
        LOOP
            IF NOT has_column_privilege(app_role, table_oid, column_object.attnum, 'SELECT')
                OR has_column_privilege(app_role, table_oid, column_object.attnum, 'INSERT')
                    <> (policy.can_insert AND column_object.attidentity = '')
                OR has_column_privilege(app_role, table_oid, column_object.attnum, 'UPDATE')
                    <> (column_object.attname::TEXT = ANY(policy.editable_columns))
                OR has_column_privilege(app_role, table_oid, column_object.attnum, 'REFERENCES')
                OR has_column_privilege(app_role, table_oid, column_object.attnum, 'INSERT WITH GRANT OPTION')
                OR has_column_privilege(app_role, table_oid, column_object.attnum, 'UPDATE WITH GRANT OPTION') THEN
                RAISE EXCEPTION 'Effective column privileges exceed the explicit policy for %', policy.table_name;
            END IF;
        END LOOP;
        IF has_table_privilege(app_role, table_oid, 'DELETE') <> policy.can_delete
            OR has_table_privilege(app_role, table_oid, 'TRUNCATE')
            OR has_table_privilege(app_role, table_oid, 'TRIGGER')
            OR has_table_privilege(app_role, table_oid, 'MAINTAIN') THEN
            RAISE EXCEPTION 'Effective table privileges exceed the explicit policy for %', policy.table_name;
        END IF;
    END LOOP;

    SELECT string_agg(format('%I', attname), ', ' ORDER BY attnum) INTO all_columns
        FROM pg_attribute WHERE attrelid = 'public.schema_migrations'::regclass
        AND attnum > 0 AND NOT attisdropped;
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.schema_migrations FROM %I', app_role);
    EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE public.schema_migrations FROM %I', all_columns, app_role);
    IF has_any_column_privilege(app_role, 'public.schema_migrations', 'SELECT')
        OR has_any_column_privilege(app_role, 'public.schema_migrations', 'INSERT')
        OR has_any_column_privilege(app_role, 'public.schema_migrations', 'UPDATE')
        OR has_any_column_privilege(app_role, 'public.schema_migrations', 'REFERENCES')
        OR has_table_privilege(app_role, 'public.schema_migrations', 'DELETE, TRUNCATE, TRIGGER, MAINTAIN') THEN
        RAISE EXCEPTION 'Effective permissions still expose migration metadata';
    END IF;

    FOR sequence_object IN SELECT DISTINCT pg_get_serial_sequence(format('public.%I', c.relname), a.attname) AS name
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_attribute a ON a.attrelid = c.oid AND a.attidentity = 'a'
        WHERE n.nspname = 'public' AND c.relname = ANY(functional_tables)
    LOOP
        EXECUTE format('REVOKE ALL PRIVILEGES ON SEQUENCE %s FROM %I', sequence_object.name, app_role);
        IF has_sequence_privilege(app_role, sequence_object.name, 'USAGE')
            OR has_sequence_privilege(app_role, sequence_object.name, 'SELECT')
            OR has_sequence_privilege(app_role, sequence_object.name, 'UPDATE') THEN
            RAISE EXCEPTION 'Inherited sequence permissions require separate provisioning review';
        END IF;
    END LOOP;
END
$permissions$;
