-- migrate:up
-- CafeRacer I00.2: docs/05 sections 4.1, 5.1-5.3; docs/06 AT-05 and AT-18.
-- Dbmate supplies the transaction. No manual BEGIN/COMMIT or transaction:false.
-- This migration implements declarative guarantees, not the services in docs/05 5.4.
-- Prerequisites: PostgreSQL 18, verified public ownership/privileges/search_path.
SET LOCAL search_path = pg_catalog, public;

-- Shared infrastructure: preserve a pre-existing extension, including on rollback.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;

-- 5.1.5, 5.3.5: active establishments require both coordinates.
CREATE TABLE public.establishments (
    est_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    est_trade_name TEXT NOT NULL
        CONSTRAINT est_trade_name_nonblank CHECK (est_trade_name ~ '[^[:space:]]'),
    est_address TEXT NOT NULL
        CONSTRAINT est_address_nonblank CHECK (est_address ~ '[^[:space:]]'),
    est_active BOOLEAN NOT NULL,
    est_description TEXT
        CONSTRAINT est_description_nonblank CHECK (est_description IS NULL OR est_description ~ '[^[:space:]]'),
    est_latitude NUMERIC(9,6)
        CONSTRAINT est_latitude_range CHECK (est_latitude IS NULL OR est_latitude BETWEEN -90 AND 90),
    est_longitude NUMERIC(9,6)
        CONSTRAINT est_longitude_range CHECK (est_longitude IS NULL OR est_longitude BETWEEN -180 AND 180),
    est_opening_hours TEXT
        CONSTRAINT est_opening_hours_nonblank CHECK (est_opening_hours IS NULL OR est_opening_hours ~ '[^[:space:]]'),
    est_contact_phone TEXT
        CONSTRAINT est_contact_phone_nonblank CHECK (est_contact_phone IS NULL OR est_contact_phone ~ '[^[:space:]]'),
    est_contact_email TEXT
        CONSTRAINT est_contact_email_nonblank CHECK (est_contact_email IS NULL OR est_contact_email ~ '[^[:space:]]'),
    est_operational_notices TEXT
        CONSTRAINT est_operational_notices_nonblank CHECK (est_operational_notices IS NULL OR est_operational_notices ~ '[^[:space:]]'),
    CONSTRAINT est_coordinates_pair CHECK (
        (est_latitude IS NULL) = (est_longitude IS NULL)
    ),
    CONSTRAINT est_active_coordinates CHECK (
        NOT est_active OR (est_latitude IS NOT NULL AND est_longitude IS NOT NULL)
    )
);

-- 5.1.6, 5.3.5: the demonstration catalogue is not seeded here.
CREATE TABLE public.service_types (
    stp_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stp_name TEXT NOT NULL
        CONSTRAINT stp_name_nonblank CHECK (stp_name ~ '[^[:space:]]'),
    CONSTRAINT stp_name_no_outer_whitespace CHECK (
        stp_name !~ '^[[:space:]]|[[:space:]]$'
    )
);

CREATE UNIQUE INDEX stp_name_normalized_uq
    ON public.service_types (lower(btrim(stp_name)));

-- 5.1.17, 5.3.15: file bytes, MIME verification and access control belong to the backend.
CREATE TABLE public.files (
    fil_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fil_file_kind TEXT NOT NULL
        CONSTRAINT fil_file_kind_domain CHECK (fil_file_kind IN ('image', 'gpx')),
    fil_storage_locator TEXT NOT NULL
        CONSTRAINT fil_storage_locator_nonblank CHECK (fil_storage_locator ~ '[^[:space:]]'),
    fil_original_name TEXT NOT NULL
        CONSTRAINT fil_original_name_nonblank CHECK (fil_original_name ~ '[^[:space:]]'),
    fil_mime_type TEXT NOT NULL
        CONSTRAINT fil_mime_type_nonblank CHECK (fil_mime_type ~ '[^[:space:]]'),
    fil_size_bytes BIGINT NOT NULL CONSTRAINT fil_size_bytes_range CHECK (fil_size_bytes >= 0),
    fil_width INTEGER CONSTRAINT fil_width_range CHECK (fil_width IS NULL OR fil_width > 0),
    fil_height INTEGER CONSTRAINT fil_height_range CHECK (fil_height IS NULL OR fil_height > 0),
    CONSTRAINT fil_storage_locator_uq UNIQUE (fil_storage_locator)
);

-- 5.1.16, 5.3.14: a valid primary image on publication is a cross-table service guarantee.
CREATE TABLE public.merchandise_products (
    mpr_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mpr_publication_status TEXT NOT NULL DEFAULT 'draft'
        CONSTRAINT mpr_publication_status_domain CHECK (mpr_publication_status IN ('draft', 'published', 'withdrawn')),
    mpr_name TEXT
        CONSTRAINT mpr_name_nonblank CHECK (mpr_name IS NULL OR mpr_name ~ '[^[:space:]]'),
    mpr_description TEXT
        CONSTRAINT mpr_description_nonblank CHECK (mpr_description IS NULL OR mpr_description ~ '[^[:space:]]'),
    mpr_category TEXT
        CONSTRAINT mpr_category_domain CHECK (mpr_category IS NULL OR mpr_category IN ('clothing', 'accessories', 'complements', 'other')),
    mpr_price_eur NUMERIC(12,2)
        CONSTRAINT mpr_price_eur_range CHECK (mpr_price_eur IS NULL OR (mpr_price_eur > 0 AND mpr_price_eur < 'Infinity'::NUMERIC)),
    mpr_sizes_description TEXT
        CONSTRAINT mpr_sizes_description_nonblank CHECK (mpr_sizes_description IS NULL OR mpr_sizes_description ~ '[^[:space:]]'),
    mpr_colours_description TEXT
        CONSTRAINT mpr_colours_description_nonblank CHECK (mpr_colours_description IS NULL OR mpr_colours_description ~ '[^[:space:]]'),
    mpr_features_description TEXT
        CONSTRAINT mpr_features_description_nonblank CHECK (mpr_features_description IS NULL OR mpr_features_description ~ '[^[:space:]]'),
    CONSTRAINT mpr_published_fields CHECK (
        mpr_publication_status <> 'published'
        OR (mpr_name IS NOT NULL AND mpr_description IS NOT NULL
            AND mpr_category IS NOT NULL AND mpr_price_eur IS NOT NULL)
    )
);

CREATE INDEX mpr_published_category_idx
    ON public.merchandise_products (mpr_category, mpr_id)
    WHERE mpr_publication_status = 'published';

-- 5.1.1, 5.3.1: a manager may have no assignment; several managers may share a local.
CREATE TABLE public.users (
    usr_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usr_name TEXT NOT NULL
        CONSTRAINT usr_name_nonblank CHECK (usr_name ~ '[^[:space:]]'),
    usr_last_name TEXT NOT NULL
        CONSTRAINT usr_last_name_nonblank CHECK (usr_last_name ~ '[^[:space:]]'),
    usr_phone TEXT NOT NULL
        CONSTRAINT usr_phone_nonblank CHECK (usr_phone ~ '[^[:space:]]'),
    usr_email TEXT NOT NULL
        CONSTRAINT usr_email_nonblank CHECK (usr_email ~ '[^[:space:]]'),
    usr_password_hash TEXT NOT NULL
        CONSTRAINT usr_password_hash_nonblank CHECK (usr_password_hash ~ '[^[:space:]]'),
    usr_active BOOLEAN NOT NULL DEFAULT TRUE,
    usr_administrative_role TEXT
        CONSTRAINT usr_administrative_role_domain CHECK (usr_administrative_role IS NULL OR usr_administrative_role IN ('establishment_manager', 'general_administrator')),
    usr_est_managed_id BIGINT,
    CONSTRAINT usr_email_no_outer_whitespace CHECK (
        usr_email !~ '^[[:space:]]|[[:space:]]$'
    ),
    CONSTRAINT usr_managed_establishment_role CHECK (
        usr_est_managed_id IS NULL
        OR usr_administrative_role IS NOT DISTINCT FROM 'establishment_manager'
    ),
    CONSTRAINT usr_est_managed_id_fk FOREIGN KEY (usr_est_managed_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX usr_email_normalized_uq
    ON public.users (lower(btrim(usr_email)));

-- 5.1.2: existence of the first period is enforced by the confirmation service.
CREATE TABLE public.memberships (
    mbr_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mbr_usr_id BIGINT NOT NULL,
    CONSTRAINT mbr_usr_id_uq UNIQUE (mbr_usr_id),
    CONSTRAINT mbr_usr_id_fk FOREIGN KEY (mbr_usr_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

-- 5.1.3, 5.3.2: approved tariff selection and the current local month are service checks.
CREATE TABLE public.membership_requests (
    mrq_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mrq_usr_id BIGINT NOT NULL,
    mrq_plan TEXT NOT NULL
        CONSTRAINT mrq_plan_domain CHECK (mrq_plan IN ('monthly', 'quarterly', 'semiannual', 'annual')),
    mrq_status TEXT NOT NULL DEFAULT 'pending'
        CONSTRAINT mrq_status_domain CHECK (mrq_status IN ('pending', 'confirmed')),
    mrq_requested_at TIMESTAMPTZ NOT NULL
        CONSTRAINT mrq_requested_at_finite CHECK (isfinite(mrq_requested_at)),
    mrq_confirmed_at TIMESTAMPTZ
        CONSTRAINT mrq_confirmed_at_finite CHECK (mrq_confirmed_at IS NULL OR isfinite(mrq_confirmed_at)),
    mrq_usr_confirmed_by_id BIGINT,
    mrq_conditions_version INTEGER NOT NULL,
    mrq_accepted_version INTEGER,
    mrq_conditions_updated_at TIMESTAMPTZ
        CONSTRAINT mrq_conditions_updated_at_finite CHECK (mrq_conditions_updated_at IS NULL OR isfinite(mrq_conditions_updated_at)),
    mrq_accepted_at TIMESTAMPTZ
        CONSTRAINT mrq_accepted_at_finite CHECK (mrq_accepted_at IS NULL OR isfinite(mrq_accepted_at)),
    mrq_reference_date DATE
        CONSTRAINT mrq_reference_date_finite CHECK (mrq_reference_date IS NULL OR isfinite(mrq_reference_date)),
    mrq_plan_months INTEGER NOT NULL,
    mrq_plan_price_eur NUMERIC(12,2) NOT NULL
        CONSTRAINT mrq_plan_price_eur_range CHECK (mrq_plan_price_eur > 0 AND mrq_plan_price_eur < 'Infinity'::NUMERIC),
    mrq_monthly_price_eur NUMERIC(12,2) NOT NULL
        CONSTRAINT mrq_monthly_price_eur_range CHECK (mrq_monthly_price_eur > 0 AND mrq_monthly_price_eur < 'Infinity'::NUMERIC),
    mrq_end_date DATE
        CONSTRAINT mrq_end_date_finite CHECK (mrq_end_date IS NULL OR isfinite(mrq_end_date)),
    mrq_estimated_amount_eur NUMERIC(12,2)
        CONSTRAINT mrq_estimated_amount_eur_range CHECK (mrq_estimated_amount_eur IS NULL OR (mrq_estimated_amount_eur >= 0 AND mrq_estimated_amount_eur < 'Infinity'::NUMERIC)),
    mrq_confirmed_amount_eur NUMERIC(12,2)
        CONSTRAINT mrq_confirmed_amount_eur_range CHECK (mrq_confirmed_amount_eur IS NULL OR (mrq_confirmed_amount_eur >= 0 AND mrq_confirmed_amount_eur < 'Infinity'::NUMERIC)),
    CONSTRAINT mrq_plan_duration CHECK (
        (mrq_plan = 'monthly' AND mrq_plan_months = 1)
        OR (mrq_plan = 'quarterly' AND mrq_plan_months = 3)
        OR (mrq_plan = 'semiannual' AND mrq_plan_months = 6)
        OR (mrq_plan = 'annual' AND mrq_plan_months = 12)
    ),
    CONSTRAINT mrq_tariff_coherence CHECK (
        mrq_plan_price_eur = mrq_plan_months * mrq_monthly_price_eur
    ),
    CONSTRAINT mrq_conditions_version_positive CHECK (
        mrq_conditions_version > 0
    ),
    CONSTRAINT mrq_accepted_version_range CHECK (
        mrq_accepted_version IS NULL
        OR (mrq_accepted_version > 0 AND mrq_accepted_version <= mrq_conditions_version)
    ),
    CONSTRAINT mrq_acceptance_pair CHECK (
        (mrq_accepted_version IS NULL) = (mrq_accepted_at IS NULL)
    ),
    CONSTRAINT mrq_confirmation_state CHECK (
        (mrq_status = 'pending'
            AND mrq_confirmed_at IS NULL AND mrq_usr_confirmed_by_id IS NULL
            AND mrq_confirmed_amount_eur IS NULL)
        OR (mrq_status = 'confirmed'
            AND mrq_confirmed_at IS NOT NULL AND mrq_usr_confirmed_by_id IS NOT NULL
            AND mrq_confirmed_amount_eur IS NOT NULL AND mrq_accepted_version IS NOT NULL
            AND mrq_accepted_at IS NOT NULL AND mrq_reference_date IS NOT NULL
            AND mrq_end_date IS NOT NULL AND mrq_accepted_version = mrq_conditions_version)
    ),
    CONSTRAINT mrq_current_acceptance_time CHECK (
        mrq_conditions_updated_at IS NULL
        OR mrq_accepted_version IS DISTINCT FROM mrq_conditions_version
        OR (mrq_accepted_at IS NOT NULL AND mrq_accepted_at >= mrq_conditions_updated_at)
    ),
    CONSTRAINT mrq_confirmation_chronology CHECK (
        mrq_confirmed_at IS NULL
        OR (mrq_accepted_at IS NOT NULL AND mrq_confirmed_at >= mrq_requested_at
            AND mrq_confirmed_at >= mrq_accepted_at)
    ),
    CONSTRAINT mrq_end_date_calendar CHECK (
        mrq_end_date IS NULL
        OR (EXTRACT(DAY FROM mrq_end_date) = 1
            AND (mrq_reference_date IS NULL OR mrq_end_date > mrq_reference_date))
    ),
    CONSTRAINT mrq_usr_id_fk FOREIGN KEY (mrq_usr_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT mrq_usr_confirmed_by_id_fk FOREIGN KEY (mrq_usr_confirmed_by_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX mrq_pending_user_uq
    ON public.membership_requests (mrq_usr_id)
    WHERE mrq_status = 'pending';

-- 5.1.4, 5.3.3: half-open periods; no stored range column.
CREATE TABLE public.membership_periods (
    mpe_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mpe_mbr_id BIGINT NOT NULL,
    mpe_mrq_id BIGINT NOT NULL,
    mpe_plan TEXT NOT NULL
        CONSTRAINT mpe_plan_domain CHECK (mpe_plan IN ('monthly', 'quarterly', 'semiannual', 'annual')),
    mpe_start_date DATE NOT NULL
        CONSTRAINT mpe_start_date_finite CHECK (isfinite(mpe_start_date)),
    mpe_end_date DATE NOT NULL
        CONSTRAINT mpe_end_date_finite CHECK (isfinite(mpe_end_date)),
    CONSTRAINT mpe_mrq_id_uq UNIQUE (mpe_mrq_id),
    CONSTRAINT mpe_dates_order CHECK (
        mpe_start_date < mpe_end_date
    ),
    CONSTRAINT mpe_end_date_calendar CHECK (
        EXTRACT(DAY FROM mpe_end_date) = 1
    ),
    CONSTRAINT mpe_no_overlap EXCLUDE USING GIST (
        mpe_mbr_id WITH =,
        (daterange(mpe_start_date, mpe_end_date, '[)')) WITH &&
    ),
    CONSTRAINT mpe_mbr_id_fk FOREIGN KEY (mpe_mbr_id)
        REFERENCES public.memberships (mbr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT mpe_mrq_id_fk FOREIGN KEY (mpe_mrq_id)
        REFERENCES public.membership_requests (mrq_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

-- 5.1.7, 5.3.5: no uniqueness on establishment/type or service names.
CREATE TABLE public.establishment_services (
    esv_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    esv_est_id BIGINT NOT NULL,
    esv_stp_id BIGINT NOT NULL,
    esv_name TEXT
        CONSTRAINT esv_name_nonblank CHECK (esv_name IS NULL OR esv_name ~ '[^[:space:]]'),
    esv_description TEXT
        CONSTRAINT esv_description_nonblank CHECK (esv_description IS NULL OR esv_description ~ '[^[:space:]]'),
    esv_available BOOLEAN NOT NULL,
    CONSTRAINT esv_est_id_fk FOREIGN KEY (esv_est_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT esv_stp_id_fk FOREIGN KEY (esv_stp_id)
        REFERENCES public.service_types (stp_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE INDEX esv_establishment_idx
    ON public.establishment_services (esv_est_id, esv_id);

-- 5.1.8, 5.3.6: ordinary UNIQUE permits NULLs; account creation and balances need services.
CREATE TABLE public.credit_accounts (
    cac_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cac_usr_id BIGINT,
    cac_est_id BIGINT,
    cac_balance INTEGER NOT NULL DEFAULT 0 CONSTRAINT cac_balance_range CHECK (cac_balance >= 0),
    CONSTRAINT cac_owner_xor CHECK (
        (cac_usr_id IS NOT NULL) <> (cac_est_id IS NOT NULL)
    ),
    CONSTRAINT cac_usr_id_uq UNIQUE (cac_usr_id),
    CONSTRAINT cac_est_id_uq UNIQUE (cac_est_id),
    CONSTRAINT cac_usr_id_fk FOREIGN KEY (cac_usr_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT cac_est_id_fk FOREIGN KEY (cac_est_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

-- 5.1.10, 5.3.9/13: transfer irreversibility, complete points and GPX type need services.
CREATE TABLE public.routes (
    rte_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rte_name TEXT NOT NULL
        CONSTRAINT rte_name_nonblank CHECK (rte_name ~ '[^[:space:]]'),
    rte_difficulty TEXT NOT NULL
        CONSTRAINT rte_difficulty_domain CHECK (rte_difficulty IN ('easy', 'medium', 'difficult')),
    rte_route_type TEXT NOT NULL
        CONSTRAINT rte_route_type_domain CHECK (rte_route_type IN ('circular', 'linear')),
    rte_publication_status TEXT NOT NULL
        CONSTRAINT rte_publication_status_domain CHECK (rte_publication_status IN ('unpublished', 'published', 'withdrawn')),
    rte_short_description TEXT
        CONSTRAINT rte_short_description_nonblank CHECK (rte_short_description IS NULL OR rte_short_description ~ '[^[:space:]]'),
    rte_full_description TEXT
        CONSTRAINT rte_full_description_nonblank CHECK (rte_full_description IS NULL OR rte_full_description ~ '[^[:space:]]'),
    rte_geographic_area TEXT
        CONSTRAINT rte_geographic_area_nonblank CHECK (rte_geographic_area IS NULL OR rte_geographic_area ~ '[^[:space:]]'),
    rte_estimated_duration INTEGER CONSTRAINT rte_duration_range CHECK (rte_estimated_duration IS NULL OR rte_estimated_duration > 0),
    rte_approximate_distance NUMERIC(10,2)
        CONSTRAINT rte_distance_range CHECK (rte_approximate_distance IS NULL OR (rte_approximate_distance >= 0 AND rte_approximate_distance < 'Infinity'::NUMERIC)),
    rte_offroad_percentage NUMERIC
        CONSTRAINT rte_offroad_range CHECK (rte_offroad_percentage IS NULL OR rte_offroad_percentage BETWEEN 0 AND 100),
    rte_est_origin_id BIGINT,
    rte_est_responsible_id BIGINT,
    rte_fil_gpx_id BIGINT,
    CONSTRAINT rte_local_responsibility CHECK (
        rte_est_responsible_id IS NULL
        OR (rte_est_origin_id IS NOT NULL AND rte_est_responsible_id = rte_est_origin_id)
    ),
    CONSTRAINT rte_publication_central CHECK (
        rte_publication_status = 'unpublished' OR rte_est_responsible_id IS NULL
    ),
    CONSTRAINT rte_est_origin_id_fk FOREIGN KEY (rte_est_origin_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rte_est_responsible_id_fk FOREIGN KEY (rte_est_responsible_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rte_fil_gpx_id_fk FOREIGN KEY (rte_fil_gpx_id)
        REFERENCES public.files (fil_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE INDEX rte_catalogue_idx
    ON public.routes (rte_publication_status, rte_id);

CREATE INDEX rte_responsibility_idx
    ON public.routes (rte_est_responsible_id, rte_id)
    WHERE rte_est_responsible_id IS NOT NULL;

CREATE INDEX rte_origin_idx
    ON public.routes (rte_est_origin_id, rte_id)
    WHERE rte_est_origin_id IS NOT NULL;

-- 5.1.11, 5.3.9; API-B06: no new lower bound or consecutive numbering for positions.
CREATE TABLE public.route_points (
    rpt_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rpt_rte_id BIGINT NOT NULL,
    rpt_sort_order INTEGER NOT NULL,
    rpt_point_role TEXT NOT NULL
        CONSTRAINT rpt_point_role_domain CHECK (rpt_point_role IN ('departure', 'intermediate', 'arrival')),
    rpt_est_id BIGINT,
    rpt_name TEXT
        CONSTRAINT rpt_name_nonblank CHECK (rpt_name IS NULL OR rpt_name ~ '[^[:space:]]'),
    rpt_latitude NUMERIC(9,6) NOT NULL
        CONSTRAINT rpt_latitude_range CHECK (rpt_latitude BETWEEN -90 AND 90),
    rpt_longitude NUMERIC(9,6) NOT NULL
        CONSTRAINT rpt_longitude_range CHECK (rpt_longitude BETWEEN -180 AND 180),
    CONSTRAINT rpt_route_position_uq UNIQUE (rpt_rte_id, rpt_sort_order),
    CONSTRAINT rpt_rte_id_fk FOREIGN KEY (rpt_rte_id)
        REFERENCES public.routes (rte_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rpt_est_id_fk FOREIGN KEY (rpt_est_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX rpt_departure_uq
    ON public.route_points (rpt_rte_id)
    WHERE rpt_point_role = 'departure';

CREATE UNIQUE INDEX rpt_arrival_uq
    ON public.route_points (rpt_rte_id)
    WHERE rpt_point_role = 'arrival';

-- 5.1.12, 5.3.10: publication/cancellation are independent; no current-time CHECK.
CREATE TABLE public.events (
    evt_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evt_est_id BIGINT NOT NULL,
    evt_title TEXT NOT NULL
        CONSTRAINT evt_title_nonblank CHECK (evt_title ~ '[^[:space:]]'),
    evt_description TEXT NOT NULL
        CONSTRAINT evt_description_nonblank CHECK (evt_description ~ '[^[:space:]]'),
    evt_starts_at TIMESTAMPTZ NOT NULL
        CONSTRAINT evt_starts_at_finite CHECK (isfinite(evt_starts_at)),
    evt_expected_end_at TIMESTAMPTZ NOT NULL
        CONSTRAINT evt_expected_end_at_finite CHECK (isfinite(evt_expected_end_at)),
    evt_access_mode TEXT NOT NULL
        CONSTRAINT evt_access_mode_domain CHECK (evt_access_mode IN ('informational', 'registered_users', 'active_members')),
    evt_publication_status TEXT NOT NULL
        CONSTRAINT evt_publication_status_domain CHECK (evt_publication_status IN ('unpublished', 'published', 'withdrawn')),
    evt_cancelled BOOLEAN NOT NULL,
    evt_capacity INTEGER,
    evt_credit_cost INTEGER,
    evt_registration_starts_at TIMESTAMPTZ
        CONSTRAINT evt_registration_starts_at_finite CHECK (evt_registration_starts_at IS NULL OR isfinite(evt_registration_starts_at)),
    evt_registration_ends_at TIMESTAMPTZ
        CONSTRAINT evt_registration_ends_at_finite CHECK (evt_registration_ends_at IS NULL OR isfinite(evt_registration_ends_at)),
    CONSTRAINT evt_dates_order CHECK (
        evt_starts_at < evt_expected_end_at
    ),
    CONSTRAINT evt_reservation_fields CHECK (
        (evt_access_mode = 'informational'
            AND evt_capacity IS NULL AND evt_credit_cost IS NULL
            AND evt_registration_starts_at IS NULL AND evt_registration_ends_at IS NULL)
        OR (evt_access_mode IN ('registered_users', 'active_members')
            AND evt_capacity IS NOT NULL AND evt_capacity > 0
            AND evt_credit_cost IS NOT NULL AND evt_credit_cost >= 0
            AND evt_registration_starts_at IS NOT NULL AND evt_registration_ends_at IS NOT NULL
            AND evt_registration_starts_at < evt_registration_ends_at
            AND evt_registration_ends_at <= evt_starts_at)
    ),
    CONSTRAINT evt_est_id_fk FOREIGN KEY (evt_est_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE INDEX evt_establishment_time_idx
    ON public.events (evt_est_id, evt_starts_at, evt_id);

-- 5.1.13, 5.3.10/13: complete routes, permissions and capacity are service guarantees.
CREATE TABLE public.organized_rides (
    ord_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ord_est_id BIGINT NOT NULL,
    ord_rte_id BIGINT NOT NULL,
    ord_title TEXT NOT NULL
        CONSTRAINT ord_title_nonblank CHECK (ord_title ~ '[^[:space:]]'),
    ord_meeting_point TEXT NOT NULL
        CONSTRAINT ord_meeting_point_nonblank CHECK (ord_meeting_point ~ '[^[:space:]]'),
    ord_starts_at TIMESTAMPTZ NOT NULL
        CONSTRAINT ord_starts_at_finite CHECK (isfinite(ord_starts_at)),
    ord_expected_end_at TIMESTAMPTZ NOT NULL
        CONSTRAINT ord_expected_end_at_finite CHECK (isfinite(ord_expected_end_at)),
    ord_capacity INTEGER NOT NULL CONSTRAINT ord_capacity_range CHECK (ord_capacity > 0),
    ord_credit_cost INTEGER NOT NULL CONSTRAINT ord_credit_cost_range CHECK (ord_credit_cost >= 0),
    ord_registration_starts_at TIMESTAMPTZ NOT NULL
        CONSTRAINT ord_registration_starts_at_finite CHECK (isfinite(ord_registration_starts_at)),
    ord_registration_ends_at TIMESTAMPTZ NOT NULL
        CONSTRAINT ord_registration_ends_at_finite CHECK (isfinite(ord_registration_ends_at)),
    ord_publication_status TEXT NOT NULL
        CONSTRAINT ord_publication_status_domain CHECK (ord_publication_status IN ('unpublished', 'published', 'withdrawn')),
    ord_cancelled BOOLEAN NOT NULL,
    ord_description TEXT
        CONSTRAINT ord_description_nonblank CHECK (ord_description IS NULL OR ord_description ~ '[^[:space:]]'),
    ord_participation_conditions TEXT
        CONSTRAINT ord_participation_conditions_nonblank CHECK (ord_participation_conditions IS NULL OR ord_participation_conditions ~ '[^[:space:]]'),
    CONSTRAINT ord_dates_order CHECK (
        ord_starts_at < ord_expected_end_at
    ),
    CONSTRAINT ord_registration_order CHECK (
        ord_registration_starts_at < ord_registration_ends_at
        AND ord_registration_ends_at <= ord_starts_at
    ),
    CONSTRAINT ord_est_id_fk FOREIGN KEY (ord_est_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT ord_rte_id_fk FOREIGN KEY (ord_rte_id)
        REFERENCES public.routes (rte_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE INDEX ord_establishment_time_idx
    ON public.organized_rides (ord_est_id, ord_starts_at, ord_id);

CREATE INDEX ord_route_idx
    ON public.organized_rides (ord_rte_id, ord_id);

-- 5.1.14, 5.3.11: cancelled blocks do not exclude reuse of their interval.
CREATE TABLE public.parking_blocks (
    pbl_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pbl_est_id BIGINT NOT NULL,
    pbl_starts_at TIMESTAMPTZ NOT NULL
        CONSTRAINT pbl_starts_at_finite CHECK (isfinite(pbl_starts_at)),
    pbl_ends_at TIMESTAMPTZ NOT NULL
        CONSTRAINT pbl_ends_at_finite CHECK (isfinite(pbl_ends_at)),
    pbl_capacity INTEGER NOT NULL CONSTRAINT pbl_capacity_range CHECK (pbl_capacity > 0),
    pbl_credit_cost INTEGER NOT NULL CONSTRAINT pbl_credit_cost_range CHECK (pbl_credit_cost >= 0),
    pbl_cancelled BOOLEAN NOT NULL,
    CONSTRAINT pbl_dates_order CHECK (
        pbl_starts_at < pbl_ends_at
    ),
    CONSTRAINT pbl_no_active_overlap EXCLUDE USING GIST (
        pbl_est_id WITH =,
        (tstzrange(pbl_starts_at, pbl_ends_at, '[)')) WITH &&
    ) WHERE (pbl_cancelled = FALSE),
    CONSTRAINT pbl_est_id_fk FOREIGN KEY (pbl_est_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE INDEX pbl_establishment_time_idx
    ON public.parking_blocks (pbl_est_id, pbl_starts_at, pbl_id);

-- 5.1.15, 5.3.12/13: the service preserves historical establishment/cost and checks capacity.
CREATE TABLE public.reservations (
    rsv_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rsv_usr_id BIGINT NOT NULL,
    rsv_evt_id BIGINT,
    rsv_ord_id BIGINT,
    rsv_pbl_id BIGINT,
    rsv_est_historical_id BIGINT NOT NULL,
    rsv_confirmed_at TIMESTAMPTZ NOT NULL
        CONSTRAINT rsv_confirmed_at_finite CHECK (isfinite(rsv_confirmed_at)),
    rsv_status TEXT NOT NULL
        CONSTRAINT rsv_status_domain CHECK (rsv_status IN ('confirmed', 'cancelled')),
    rsv_credits_spent INTEGER NOT NULL CONSTRAINT rsv_credits_spent_range CHECK (rsv_credits_spent >= 0),
    rsv_cancelled_at TIMESTAMPTZ
        CONSTRAINT rsv_cancelled_at_finite CHECK (rsv_cancelled_at IS NULL OR isfinite(rsv_cancelled_at)),
    rsv_cancellation_origin TEXT
        CONSTRAINT rsv_cancellation_origin_domain CHECK (rsv_cancellation_origin IS NULL OR rsv_cancellation_origin IN ('user', 'administrative', 'resource_cancellation', 'account_deactivation')),
    rsv_usr_cancelled_by_id BIGINT,
    rsv_cancellation_reason TEXT
        CONSTRAINT rsv_cancellation_reason_nonblank CHECK (rsv_cancellation_reason IS NULL OR rsv_cancellation_reason ~ '[^[:space:]]'),
    CONSTRAINT rsv_resource_xor CHECK (
        num_nonnulls(rsv_evt_id, rsv_ord_id, rsv_pbl_id) = 1
    ),
    CONSTRAINT rsv_cancellation_state CHECK (
        (rsv_status = 'confirmed'
            AND rsv_cancelled_at IS NULL AND rsv_cancellation_origin IS NULL
            AND rsv_usr_cancelled_by_id IS NULL AND rsv_cancellation_reason IS NULL)
        OR (rsv_status = 'cancelled'
            AND rsv_cancelled_at IS NOT NULL AND rsv_cancellation_origin IS NOT NULL
            AND rsv_cancelled_at >= rsv_confirmed_at)
    ),
    CONSTRAINT rsv_cancellation_actor CHECK (
        rsv_cancellation_origin IS NULL
        OR (rsv_cancellation_origin = 'user'
            AND rsv_usr_cancelled_by_id IS NOT NULL AND rsv_usr_cancelled_by_id = rsv_usr_id)
        OR (rsv_cancellation_origin = 'administrative' AND rsv_usr_cancelled_by_id IS NOT NULL)
        OR (rsv_cancellation_origin IN ('resource_cancellation', 'account_deactivation')
            AND rsv_usr_cancelled_by_id IS NULL)
    ),
    CONSTRAINT rsv_usr_id_fk FOREIGN KEY (rsv_usr_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rsv_evt_id_fk FOREIGN KEY (rsv_evt_id)
        REFERENCES public.events (evt_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rsv_ord_id_fk FOREIGN KEY (rsv_ord_id)
        REFERENCES public.organized_rides (ord_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rsv_pbl_id_fk FOREIGN KEY (rsv_pbl_id)
        REFERENCES public.parking_blocks (pbl_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rsv_est_historical_id_fk FOREIGN KEY (rsv_est_historical_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rsv_usr_cancelled_by_id_fk FOREIGN KEY (rsv_usr_cancelled_by_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX rsv_confirmed_event_uq
    ON public.reservations (rsv_usr_id, rsv_evt_id)
    WHERE rsv_status = 'confirmed' AND rsv_evt_id IS NOT NULL;

CREATE UNIQUE INDEX rsv_confirmed_ride_uq
    ON public.reservations (rsv_usr_id, rsv_ord_id)
    WHERE rsv_status = 'confirmed' AND rsv_ord_id IS NOT NULL;

CREATE UNIQUE INDEX rsv_confirmed_parking_uq
    ON public.reservations (rsv_usr_id, rsv_pbl_id)
    WHERE rsv_status = 'confirmed' AND rsv_pbl_id IS NOT NULL;

CREATE INDEX rsv_user_history_idx
    ON public.reservations (rsv_usr_id, rsv_confirmed_at DESC, rsv_id DESC);

CREATE INDEX rsv_evt_resource_idx
    ON public.reservations (rsv_evt_id, rsv_status, rsv_id)
    WHERE rsv_evt_id IS NOT NULL;

CREATE INDEX rsv_ord_resource_idx
    ON public.reservations (rsv_ord_id, rsv_status, rsv_id)
    WHERE rsv_ord_id IS NOT NULL;

CREATE INDEX rsv_pbl_resource_idx
    ON public.reservations (rsv_pbl_id, rsv_status, rsv_id)
    WHERE rsv_pbl_id IS NOT NULL;

-- 5.1.9, 5.3.7/8: transfers, balances and allocation totals require atomic backend services.
CREATE TABLE public.credit_movements (
    cmv_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cmv_cac_id BIGINT NOT NULL,
    cmv_occurred_at TIMESTAMPTZ NOT NULL
        CONSTRAINT cmv_occurred_at_finite CHECK (isfinite(cmv_occurred_at)),
    cmv_operation_type TEXT NOT NULL
        CONSTRAINT cmv_operation_type_domain CHECK (cmv_operation_type IN ('membership_allocation', 'admin_increase', 'admin_decrease', 'promotional_transfer', 'reservation_consumption', 'reservation_refund')),
    cmv_direction TEXT NOT NULL
        CONSTRAINT cmv_direction_domain CHECK (cmv_direction IN ('credit', 'debit')),
    cmv_concept TEXT NOT NULL
        CONSTRAINT cmv_concept_nonblank CHECK (cmv_concept ~ '[^[:space:]]'),
    cmv_amount INTEGER NOT NULL CONSTRAINT cmv_amount_range CHECK (cmv_amount > 0),
    cmv_reason_type TEXT
        CONSTRAINT cmv_reason_type_domain CHECK (cmv_reason_type IS NULL OR cmv_reason_type IN ('correction', 'promotion', 'other')),
    cmv_comment TEXT
        CONSTRAINT cmv_comment_nonblank CHECK (cmv_comment IS NULL OR cmv_comment ~ '[^[:space:]]'),
    cmv_origin TEXT NOT NULL
        CONSTRAINT cmv_origin_domain CHECK (cmv_origin IN ('human', 'system')),
    cmv_usr_responsible_id BIGINT,
    cmv_rsv_id BIGINT,
    cmv_cmv_original_consumption_id BIGINT,
    cmv_transfer_operation_id UUID,
    cmv_mpe_id BIGINT,
    cmv_allocation_month DATE
        CONSTRAINT cmv_allocation_month_finite CHECK (cmv_allocation_month IS NULL OR isfinite(cmv_allocation_month)),
    cmv_balance_after INTEGER NOT NULL CONSTRAINT cmv_balance_after_range CHECK (cmv_balance_after >= 0),
    CONSTRAINT cmv_type_direction CHECK (
        (cmv_operation_type IN ('membership_allocation', 'admin_increase', 'reservation_refund')
            AND cmv_direction = 'credit')
        OR (cmv_operation_type IN ('admin_decrease', 'reservation_consumption') AND cmv_direction = 'debit')
        OR cmv_operation_type = 'promotional_transfer'
    ),
    CONSTRAINT cmv_origin_actor CHECK (
        (cmv_origin = 'human' AND cmv_usr_responsible_id IS NOT NULL)
        OR (cmv_origin = 'system' AND cmv_usr_responsible_id IS NULL)
    ),
    CONSTRAINT cmv_administrative_fields CHECK (
        cmv_operation_type NOT IN ('admin_increase', 'admin_decrease', 'promotional_transfer')
        OR (cmv_origin = 'human' AND cmv_usr_responsible_id IS NOT NULL
            AND (cmv_operation_type = 'promotional_transfer'
                OR (cmv_reason_type IS NOT NULL AND cmv_comment IS NOT NULL)))
    ),
    CONSTRAINT cmv_type_references CHECK (
        (cmv_operation_type = 'membership_allocation'
            AND cmv_mpe_id IS NOT NULL AND cmv_allocation_month IS NOT NULL
            AND cmv_rsv_id IS NULL AND cmv_cmv_original_consumption_id IS NULL
            AND cmv_transfer_operation_id IS NULL)
        OR (cmv_operation_type IN ('admin_increase', 'admin_decrease')
            AND cmv_rsv_id IS NULL AND cmv_cmv_original_consumption_id IS NULL
            AND cmv_transfer_operation_id IS NULL AND cmv_mpe_id IS NULL AND cmv_allocation_month IS NULL)
        OR (cmv_operation_type = 'promotional_transfer'
            AND cmv_transfer_operation_id IS NOT NULL AND cmv_rsv_id IS NULL
            AND cmv_cmv_original_consumption_id IS NULL AND cmv_mpe_id IS NULL AND cmv_allocation_month IS NULL)
        OR (cmv_operation_type = 'reservation_consumption'
            AND cmv_rsv_id IS NOT NULL AND cmv_cmv_original_consumption_id IS NULL
            AND cmv_transfer_operation_id IS NULL AND cmv_mpe_id IS NULL AND cmv_allocation_month IS NULL)
        OR (cmv_operation_type = 'reservation_refund'
            AND cmv_rsv_id IS NOT NULL AND cmv_cmv_original_consumption_id IS NOT NULL
            AND cmv_transfer_operation_id IS NULL AND cmv_mpe_id IS NULL AND cmv_allocation_month IS NULL)
    ),
    CONSTRAINT cmv_original_not_self CHECK (
        cmv_cmv_original_consumption_id IS NULL OR cmv_cmv_original_consumption_id <> cmv_id
    ),
    CONSTRAINT cmv_transfer_uuid_v4 CHECK (
        cmv_transfer_operation_id IS NULL
        OR (uuid_extract_version(cmv_transfer_operation_id) = 4) IS TRUE
    ),
    CONSTRAINT cmv_allocation_month_calendar CHECK (
        cmv_allocation_month IS NULL OR EXTRACT(DAY FROM cmv_allocation_month) = 1
    ),
    CONSTRAINT cmv_cac_id_fk FOREIGN KEY (cmv_cac_id)
        REFERENCES public.credit_accounts (cac_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT cmv_usr_responsible_id_fk FOREIGN KEY (cmv_usr_responsible_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT cmv_rsv_id_fk FOREIGN KEY (cmv_rsv_id)
        REFERENCES public.reservations (rsv_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT cmv_cmv_original_consumption_id_fk FOREIGN KEY (cmv_cmv_original_consumption_id)
        REFERENCES public.credit_movements (cmv_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT cmv_mpe_id_fk FOREIGN KEY (cmv_mpe_id)
        REFERENCES public.membership_periods (mpe_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE INDEX cmv_account_history_idx
    ON public.credit_movements (cmv_cac_id, cmv_occurred_at DESC, cmv_id DESC);

CREATE INDEX cmv_allocations_idx
    ON public.credit_movements (cmv_cac_id, cmv_allocation_month)
    WHERE cmv_operation_type = 'membership_allocation';

CREATE UNIQUE INDEX cmv_reservation_consumption_uq
    ON public.credit_movements (cmv_rsv_id)
    WHERE cmv_operation_type = 'reservation_consumption';

CREATE UNIQUE INDEX cmv_reservation_refund_uq
    ON public.credit_movements (cmv_rsv_id)
    WHERE cmv_operation_type = 'reservation_refund';

CREATE UNIQUE INDEX cmv_original_refund_uq
    ON public.credit_movements (cmv_cmv_original_consumption_id)
    WHERE cmv_operation_type = 'reservation_refund';

CREATE UNIQUE INDEX cmv_transfer_direction_uq
    ON public.credit_movements (cmv_transfer_operation_id, cmv_direction)
    WHERE cmv_operation_type = 'promotional_transfer';

-- 5.1.18, 5.3.16: unique audit per operation, minimisation and append-only access need services/privileges.
CREATE TABLE public.operation_records (
    orc_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    orc_occurred_at TIMESTAMPTZ NOT NULL
        CONSTRAINT orc_occurred_at_finite CHECK (isfinite(orc_occurred_at)),
    orc_operation_type TEXT NOT NULL
        CONSTRAINT orc_operation_type_domain CHECK (orc_operation_type IN ('create', 'update', 'activate', 'deactivate', 'set_role', 'clear_role', 'set_manager', 'clear_manager', 'confirm_membership', 'publish', 'withdraw', 'cancel', 'credit_increase', 'credit_decrease', 'promotional_transfer')),
    orc_origin TEXT NOT NULL
        CONSTRAINT orc_origin_domain CHECK (orc_origin IN ('human', 'system')),
    orc_usr_responsible_id BIGINT,
    orc_system_origin TEXT
        CONSTRAINT orc_system_origin_nonblank CHECK (orc_system_origin IS NULL OR orc_system_origin ~ '[^[:space:]]'),
    orc_usr_id BIGINT,
    orc_mbr_id BIGINT,
    orc_est_id BIGINT,
    orc_rte_id BIGINT,
    orc_evt_id BIGINT,
    orc_ord_id BIGINT,
    orc_pbl_id BIGINT,
    orc_mpr_id BIGINT,
    orc_rsv_id BIGINT,
    orc_cmv_id BIGINT,
    orc_change_summary TEXT
        CONSTRAINT orc_change_summary_nonblank CHECK (orc_change_summary IS NULL OR orc_change_summary ~ '[^[:space:]]'),
    orc_previous_values JSONB CONSTRAINT orc_previous_values_object CHECK (orc_previous_values IS NULL OR jsonb_typeof(orc_previous_values) = 'object'),
    orc_new_values JSONB CONSTRAINT orc_new_values_object CHECK (orc_new_values IS NULL OR jsonb_typeof(orc_new_values) = 'object'),
    CONSTRAINT orc_origin_actor CHECK (
        (orc_origin = 'human' AND orc_usr_responsible_id IS NOT NULL AND orc_system_origin IS NULL)
        OR (orc_origin = 'system' AND orc_usr_responsible_id IS NULL AND orc_system_origin IS NOT NULL)
    ),
    CONSTRAINT orc_principal_xor CHECK (
        num_nonnulls(orc_usr_id, orc_mbr_id, orc_est_id, orc_rte_id, orc_evt_id,
            orc_ord_id, orc_pbl_id, orc_mpr_id, orc_rsv_id, orc_cmv_id) = 1
    ),
    CONSTRAINT orc_operation_principal CHECK (
        (orc_operation_type IN ('create', 'update')
            AND num_nonnulls(orc_est_id, orc_rte_id, orc_evt_id, orc_ord_id, orc_pbl_id, orc_mpr_id) = 1)
        OR (orc_operation_type IN ('activate', 'deactivate') AND num_nonnulls(orc_usr_id, orc_est_id) = 1)
        OR (orc_operation_type IN ('set_role', 'clear_role', 'set_manager', 'clear_manager') AND orc_usr_id IS NOT NULL)
        OR (orc_operation_type = 'confirm_membership' AND orc_mbr_id IS NOT NULL)
        OR (orc_operation_type IN ('publish', 'withdraw')
            AND num_nonnulls(orc_rte_id, orc_evt_id, orc_ord_id, orc_mpr_id) = 1)
        OR (orc_operation_type = 'cancel' AND num_nonnulls(orc_evt_id, orc_ord_id, orc_pbl_id, orc_rsv_id) = 1)
        OR (orc_operation_type IN ('credit_increase', 'credit_decrease', 'promotional_transfer') AND orc_cmv_id IS NOT NULL)
    ),
    CONSTRAINT orc_usr_responsible_id_fk FOREIGN KEY (orc_usr_responsible_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_usr_id_fk FOREIGN KEY (orc_usr_id)
        REFERENCES public.users (usr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_mbr_id_fk FOREIGN KEY (orc_mbr_id)
        REFERENCES public.memberships (mbr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_est_id_fk FOREIGN KEY (orc_est_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_rte_id_fk FOREIGN KEY (orc_rte_id)
        REFERENCES public.routes (rte_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_evt_id_fk FOREIGN KEY (orc_evt_id)
        REFERENCES public.events (evt_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_ord_id_fk FOREIGN KEY (orc_ord_id)
        REFERENCES public.organized_rides (ord_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_pbl_id_fk FOREIGN KEY (orc_pbl_id)
        REFERENCES public.parking_blocks (pbl_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_mpr_id_fk FOREIGN KEY (orc_mpr_id)
        REFERENCES public.merchandise_products (mpr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_rsv_id_fk FOREIGN KEY (orc_rsv_id)
        REFERENCES public.reservations (rsv_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT orc_cmv_id_fk FOREIGN KEY (orc_cmv_id)
        REFERENCES public.credit_movements (cmv_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE INDEX orc_chronology_idx
    ON public.operation_records (orc_occurred_at DESC, orc_id DESC);

-- 5.1, 5.3.17: primary/position are explicit; files may be reused across contents.
CREATE TABLE public.establishment_images (
    esi_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    esi_est_id BIGINT NOT NULL,
    esi_fil_id BIGINT NOT NULL,
    esi_is_primary BOOLEAN NOT NULL,
    esi_sort_order INTEGER NOT NULL CONSTRAINT esi_sort_order_range CHECK (esi_sort_order >= 0),
    CONSTRAINT esi_content_file_uq UNIQUE (esi_est_id, esi_fil_id),
    CONSTRAINT esi_content_position_uq UNIQUE (esi_est_id, esi_sort_order),
    CONSTRAINT esi_est_id_fk FOREIGN KEY (esi_est_id)
        REFERENCES public.establishments (est_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT esi_fil_id_fk FOREIGN KEY (esi_fil_id)
        REFERENCES public.files (fil_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX esi_primary_uq
    ON public.establishment_images (esi_est_id)
    WHERE esi_is_primary = TRUE;

CREATE INDEX esi_file_idx
    ON public.establishment_images (esi_fil_id);

-- 5.1, 5.3.17: primary/position are explicit; files may be reused across contents.
CREATE TABLE public.route_images (
    rti_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rti_rte_id BIGINT NOT NULL,
    rti_fil_id BIGINT NOT NULL,
    rti_is_primary BOOLEAN NOT NULL,
    rti_sort_order INTEGER NOT NULL CONSTRAINT rti_sort_order_range CHECK (rti_sort_order >= 0),
    CONSTRAINT rti_content_file_uq UNIQUE (rti_rte_id, rti_fil_id),
    CONSTRAINT rti_content_position_uq UNIQUE (rti_rte_id, rti_sort_order),
    CONSTRAINT rti_rte_id_fk FOREIGN KEY (rti_rte_id)
        REFERENCES public.routes (rte_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT rti_fil_id_fk FOREIGN KEY (rti_fil_id)
        REFERENCES public.files (fil_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX rti_primary_uq
    ON public.route_images (rti_rte_id)
    WHERE rti_is_primary = TRUE;

CREATE INDEX rti_file_idx
    ON public.route_images (rti_fil_id);

-- 5.1, 5.3.17: primary/position are explicit; files may be reused across contents.
CREATE TABLE public.event_images (
    evi_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evi_evt_id BIGINT NOT NULL,
    evi_fil_id BIGINT NOT NULL,
    evi_is_primary BOOLEAN NOT NULL,
    evi_sort_order INTEGER NOT NULL CONSTRAINT evi_sort_order_range CHECK (evi_sort_order >= 0),
    CONSTRAINT evi_content_file_uq UNIQUE (evi_evt_id, evi_fil_id),
    CONSTRAINT evi_content_position_uq UNIQUE (evi_evt_id, evi_sort_order),
    CONSTRAINT evi_evt_id_fk FOREIGN KEY (evi_evt_id)
        REFERENCES public.events (evt_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT evi_fil_id_fk FOREIGN KEY (evi_fil_id)
        REFERENCES public.files (fil_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX evi_primary_uq
    ON public.event_images (evi_evt_id)
    WHERE evi_is_primary = TRUE;

CREATE INDEX evi_file_idx
    ON public.event_images (evi_fil_id);

-- 5.1, 5.3.17: primary/position are explicit; files may be reused across contents.
CREATE TABLE public.organized_ride_images (
    ori_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ori_ord_id BIGINT NOT NULL,
    ori_fil_id BIGINT NOT NULL,
    ori_is_primary BOOLEAN NOT NULL,
    ori_sort_order INTEGER NOT NULL CONSTRAINT ori_sort_order_range CHECK (ori_sort_order >= 0),
    CONSTRAINT ori_content_file_uq UNIQUE (ori_ord_id, ori_fil_id),
    CONSTRAINT ori_content_position_uq UNIQUE (ori_ord_id, ori_sort_order),
    CONSTRAINT ori_ord_id_fk FOREIGN KEY (ori_ord_id)
        REFERENCES public.organized_rides (ord_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT ori_fil_id_fk FOREIGN KEY (ori_fil_id)
        REFERENCES public.files (fil_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX ori_primary_uq
    ON public.organized_ride_images (ori_ord_id)
    WHERE ori_is_primary = TRUE;

CREATE INDEX ori_file_idx
    ON public.organized_ride_images (ori_fil_id);

-- 5.1, 5.3.17: primary/position are explicit; files may be reused across contents.
CREATE TABLE public.merchandise_product_images (
    mpi_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mpi_mpr_id BIGINT NOT NULL,
    mpi_fil_id BIGINT NOT NULL,
    mpi_is_primary BOOLEAN NOT NULL,
    mpi_sort_order INTEGER NOT NULL CONSTRAINT mpi_sort_order_range CHECK (mpi_sort_order >= 0),
    CONSTRAINT mpi_content_file_uq UNIQUE (mpi_mpr_id, mpi_fil_id),
    CONSTRAINT mpi_content_position_uq UNIQUE (mpi_mpr_id, mpi_sort_order),
    CONSTRAINT mpi_mpr_id_fk FOREIGN KEY (mpi_mpr_id)
        REFERENCES public.merchandise_products (mpr_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE,
    CONSTRAINT mpi_fil_id_fk FOREIGN KEY (mpi_fil_id)
        REFERENCES public.files (fil_id)
        ON DELETE NO ACTION ON UPDATE NO ACTION NOT DEFERRABLE
);

CREATE UNIQUE INDEX mpi_primary_uq
    ON public.merchandise_product_images (mpi_mpr_id)
    WHERE mpi_is_primary = TRUE;

CREATE INDEX mpi_file_idx
    ON public.merchandise_product_images (mpi_fil_id);

-- migrate:down
-- Reverse dependency order. Table-owned constraints, indexes and identities are removed with each table.
-- Keep btree_gist: it is shared infrastructure and may have existed before this migration.
-- Application grants and environment provisioning are managed separately (AT-18).
DROP TABLE public.merchandise_product_images;
DROP TABLE public.organized_ride_images;
DROP TABLE public.event_images;
DROP TABLE public.route_images;
DROP TABLE public.establishment_images;
DROP TABLE public.operation_records;
DROP TABLE public.credit_movements;
DROP TABLE public.reservations;
DROP TABLE public.parking_blocks;
DROP TABLE public.organized_rides;
DROP TABLE public.events;
DROP TABLE public.route_points;
DROP TABLE public.routes;
DROP TABLE public.credit_accounts;
DROP TABLE public.establishment_services;
DROP TABLE public.membership_periods;
DROP TABLE public.membership_requests;
DROP TABLE public.memberships;
DROP TABLE public.users;
DROP TABLE public.merchandise_products;
DROP TABLE public.files;
DROP TABLE public.service_types;
DROP TABLE public.establishments;
