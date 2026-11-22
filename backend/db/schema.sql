\restrict dbmate

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: EXTENSION btree_gist; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION btree_gist IS 'support for indexing common datatypes in GiST';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: credit_accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.credit_accounts (
    cac_id bigint NOT NULL,
    cac_usr_id bigint,
    cac_est_id bigint,
    cac_balance integer DEFAULT 0 NOT NULL,
    CONSTRAINT cac_balance_range CHECK ((cac_balance >= 0)),
    CONSTRAINT cac_owner_xor CHECK (((cac_usr_id IS NOT NULL) <> (cac_est_id IS NOT NULL)))
);


--
-- Name: credit_accounts_cac_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.credit_accounts ALTER COLUMN cac_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.credit_accounts_cac_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: credit_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.credit_movements (
    cmv_id bigint NOT NULL,
    cmv_cac_id bigint NOT NULL,
    cmv_occurred_at timestamp with time zone NOT NULL,
    cmv_operation_type text NOT NULL,
    cmv_direction text NOT NULL,
    cmv_concept text NOT NULL,
    cmv_amount integer NOT NULL,
    cmv_reason_type text,
    cmv_comment text,
    cmv_origin text NOT NULL,
    cmv_usr_responsible_id bigint,
    cmv_rsv_id bigint,
    cmv_cmv_original_consumption_id bigint,
    cmv_transfer_operation_id uuid,
    cmv_mpe_id bigint,
    cmv_allocation_month date,
    cmv_balance_after integer NOT NULL,
    CONSTRAINT cmv_administrative_fields CHECK (((cmv_operation_type <> ALL (ARRAY['admin_increase'::text, 'admin_decrease'::text, 'promotional_transfer'::text])) OR ((cmv_origin = 'human'::text) AND (cmv_usr_responsible_id IS NOT NULL) AND ((cmv_operation_type = 'promotional_transfer'::text) OR ((cmv_reason_type IS NOT NULL) AND (cmv_comment IS NOT NULL)))))),
    CONSTRAINT cmv_allocation_month_calendar CHECK (((cmv_allocation_month IS NULL) OR (EXTRACT(day FROM cmv_allocation_month) = (1)::numeric))),
    CONSTRAINT cmv_allocation_month_finite CHECK (((cmv_allocation_month IS NULL) OR isfinite(cmv_allocation_month))),
    CONSTRAINT cmv_amount_range CHECK ((cmv_amount > 0)),
    CONSTRAINT cmv_balance_after_range CHECK ((cmv_balance_after >= 0)),
    CONSTRAINT cmv_comment_nonblank CHECK (((cmv_comment IS NULL) OR (cmv_comment ~ '[^[:space:]]'::text))),
    CONSTRAINT cmv_concept_nonblank CHECK ((cmv_concept ~ '[^[:space:]]'::text)),
    CONSTRAINT cmv_direction_domain CHECK ((cmv_direction = ANY (ARRAY['credit'::text, 'debit'::text]))),
    CONSTRAINT cmv_occurred_at_finite CHECK (isfinite(cmv_occurred_at)),
    CONSTRAINT cmv_operation_type_domain CHECK ((cmv_operation_type = ANY (ARRAY['membership_allocation'::text, 'admin_increase'::text, 'admin_decrease'::text, 'promotional_transfer'::text, 'reservation_consumption'::text, 'reservation_refund'::text]))),
    CONSTRAINT cmv_origin_actor CHECK ((((cmv_origin = 'human'::text) AND (cmv_usr_responsible_id IS NOT NULL)) OR ((cmv_origin = 'system'::text) AND (cmv_usr_responsible_id IS NULL)))),
    CONSTRAINT cmv_origin_domain CHECK ((cmv_origin = ANY (ARRAY['human'::text, 'system'::text]))),
    CONSTRAINT cmv_original_not_self CHECK (((cmv_cmv_original_consumption_id IS NULL) OR (cmv_cmv_original_consumption_id <> cmv_id))),
    CONSTRAINT cmv_reason_type_domain CHECK (((cmv_reason_type IS NULL) OR (cmv_reason_type = ANY (ARRAY['correction'::text, 'promotion'::text, 'other'::text])))),
    CONSTRAINT cmv_transfer_uuid_v4 CHECK (((cmv_transfer_operation_id IS NULL) OR ((uuid_extract_version(cmv_transfer_operation_id) = 4) IS TRUE))),
    CONSTRAINT cmv_type_direction CHECK ((((cmv_operation_type = ANY (ARRAY['membership_allocation'::text, 'admin_increase'::text, 'reservation_refund'::text])) AND (cmv_direction = 'credit'::text)) OR ((cmv_operation_type = ANY (ARRAY['admin_decrease'::text, 'reservation_consumption'::text])) AND (cmv_direction = 'debit'::text)) OR (cmv_operation_type = 'promotional_transfer'::text))),
    CONSTRAINT cmv_type_references CHECK ((((cmv_operation_type = 'membership_allocation'::text) AND (cmv_mpe_id IS NOT NULL) AND (cmv_allocation_month IS NOT NULL) AND (cmv_rsv_id IS NULL) AND (cmv_cmv_original_consumption_id IS NULL) AND (cmv_transfer_operation_id IS NULL)) OR ((cmv_operation_type = ANY (ARRAY['admin_increase'::text, 'admin_decrease'::text])) AND (cmv_rsv_id IS NULL) AND (cmv_cmv_original_consumption_id IS NULL) AND (cmv_transfer_operation_id IS NULL) AND (cmv_mpe_id IS NULL) AND (cmv_allocation_month IS NULL)) OR ((cmv_operation_type = 'promotional_transfer'::text) AND (cmv_transfer_operation_id IS NOT NULL) AND (cmv_rsv_id IS NULL) AND (cmv_cmv_original_consumption_id IS NULL) AND (cmv_mpe_id IS NULL) AND (cmv_allocation_month IS NULL)) OR ((cmv_operation_type = 'reservation_consumption'::text) AND (cmv_rsv_id IS NOT NULL) AND (cmv_cmv_original_consumption_id IS NULL) AND (cmv_transfer_operation_id IS NULL) AND (cmv_mpe_id IS NULL) AND (cmv_allocation_month IS NULL)) OR ((cmv_operation_type = 'reservation_refund'::text) AND (cmv_rsv_id IS NOT NULL) AND (cmv_cmv_original_consumption_id IS NOT NULL) AND (cmv_transfer_operation_id IS NULL) AND (cmv_mpe_id IS NULL) AND (cmv_allocation_month IS NULL))))
);


--
-- Name: credit_movements_cmv_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.credit_movements ALTER COLUMN cmv_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.credit_movements_cmv_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: establishment_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.establishment_images (
    esi_id bigint NOT NULL,
    esi_est_id bigint NOT NULL,
    esi_fil_id bigint NOT NULL,
    esi_is_primary boolean NOT NULL,
    esi_sort_order integer NOT NULL,
    CONSTRAINT esi_sort_order_range CHECK ((esi_sort_order >= 0))
);


--
-- Name: establishment_images_esi_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.establishment_images ALTER COLUMN esi_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.establishment_images_esi_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: establishment_services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.establishment_services (
    esv_id bigint NOT NULL,
    esv_est_id bigint NOT NULL,
    esv_stp_id bigint NOT NULL,
    esv_name text,
    esv_description text,
    esv_available boolean NOT NULL,
    CONSTRAINT esv_description_nonblank CHECK (((esv_description IS NULL) OR (esv_description ~ '[^[:space:]]'::text))),
    CONSTRAINT esv_name_nonblank CHECK (((esv_name IS NULL) OR (esv_name ~ '[^[:space:]]'::text)))
);


--
-- Name: establishment_services_esv_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.establishment_services ALTER COLUMN esv_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.establishment_services_esv_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: establishments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.establishments (
    est_id bigint NOT NULL,
    est_trade_name text NOT NULL,
    est_address text NOT NULL,
    est_active boolean NOT NULL,
    est_description text,
    est_latitude numeric(9,6),
    est_longitude numeric(9,6),
    est_opening_hours text,
    est_contact_phone text,
    est_contact_email text,
    est_operational_notices text,
    CONSTRAINT est_active_coordinates CHECK (((NOT est_active) OR ((est_latitude IS NOT NULL) AND (est_longitude IS NOT NULL)))),
    CONSTRAINT est_address_nonblank CHECK ((est_address ~ '[^[:space:]]'::text)),
    CONSTRAINT est_contact_email_nonblank CHECK (((est_contact_email IS NULL) OR (est_contact_email ~ '[^[:space:]]'::text))),
    CONSTRAINT est_contact_phone_nonblank CHECK (((est_contact_phone IS NULL) OR (est_contact_phone ~ '[^[:space:]]'::text))),
    CONSTRAINT est_coordinates_pair CHECK (((est_latitude IS NULL) = (est_longitude IS NULL))),
    CONSTRAINT est_description_nonblank CHECK (((est_description IS NULL) OR (est_description ~ '[^[:space:]]'::text))),
    CONSTRAINT est_latitude_range CHECK (((est_latitude IS NULL) OR ((est_latitude >= ('-90'::integer)::numeric) AND (est_latitude <= (90)::numeric)))),
    CONSTRAINT est_longitude_range CHECK (((est_longitude IS NULL) OR ((est_longitude >= ('-180'::integer)::numeric) AND (est_longitude <= (180)::numeric)))),
    CONSTRAINT est_opening_hours_nonblank CHECK (((est_opening_hours IS NULL) OR (est_opening_hours ~ '[^[:space:]]'::text))),
    CONSTRAINT est_operational_notices_nonblank CHECK (((est_operational_notices IS NULL) OR (est_operational_notices ~ '[^[:space:]]'::text))),
    CONSTRAINT est_trade_name_nonblank CHECK ((est_trade_name ~ '[^[:space:]]'::text))
);


--
-- Name: establishments_est_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.establishments ALTER COLUMN est_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.establishments_est_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: event_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.event_images (
    evi_id bigint NOT NULL,
    evi_evt_id bigint NOT NULL,
    evi_fil_id bigint NOT NULL,
    evi_is_primary boolean NOT NULL,
    evi_sort_order integer NOT NULL,
    CONSTRAINT evi_sort_order_range CHECK ((evi_sort_order >= 0))
);


--
-- Name: event_images_evi_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.event_images ALTER COLUMN evi_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.event_images_evi_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.events (
    evt_id bigint NOT NULL,
    evt_est_id bigint NOT NULL,
    evt_title text NOT NULL,
    evt_description text NOT NULL,
    evt_starts_at timestamp with time zone NOT NULL,
    evt_expected_end_at timestamp with time zone NOT NULL,
    evt_access_mode text NOT NULL,
    evt_publication_status text NOT NULL,
    evt_cancelled boolean NOT NULL,
    evt_capacity integer,
    evt_credit_cost integer,
    evt_registration_starts_at timestamp with time zone,
    evt_registration_ends_at timestamp with time zone,
    CONSTRAINT evt_access_mode_domain CHECK ((evt_access_mode = ANY (ARRAY['informational'::text, 'registered_users'::text, 'active_members'::text]))),
    CONSTRAINT evt_dates_order CHECK ((evt_starts_at < evt_expected_end_at)),
    CONSTRAINT evt_description_nonblank CHECK ((evt_description ~ '[^[:space:]]'::text)),
    CONSTRAINT evt_expected_end_at_finite CHECK (isfinite(evt_expected_end_at)),
    CONSTRAINT evt_publication_status_domain CHECK ((evt_publication_status = ANY (ARRAY['unpublished'::text, 'published'::text, 'withdrawn'::text]))),
    CONSTRAINT evt_registration_ends_at_finite CHECK (((evt_registration_ends_at IS NULL) OR isfinite(evt_registration_ends_at))),
    CONSTRAINT evt_registration_starts_at_finite CHECK (((evt_registration_starts_at IS NULL) OR isfinite(evt_registration_starts_at))),
    CONSTRAINT evt_reservation_fields CHECK ((((evt_access_mode = 'informational'::text) AND (evt_capacity IS NULL) AND (evt_credit_cost IS NULL) AND (evt_registration_starts_at IS NULL) AND (evt_registration_ends_at IS NULL)) OR ((evt_access_mode = ANY (ARRAY['registered_users'::text, 'active_members'::text])) AND (evt_capacity IS NOT NULL) AND (evt_capacity > 0) AND (evt_credit_cost IS NOT NULL) AND (evt_credit_cost >= 0) AND (evt_registration_starts_at IS NOT NULL) AND (evt_registration_ends_at IS NOT NULL) AND (evt_registration_starts_at < evt_registration_ends_at) AND (evt_registration_ends_at <= evt_starts_at)))),
    CONSTRAINT evt_starts_at_finite CHECK (isfinite(evt_starts_at)),
    CONSTRAINT evt_title_nonblank CHECK ((evt_title ~ '[^[:space:]]'::text))
);


--
-- Name: events_evt_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.events ALTER COLUMN evt_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.events_evt_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.files (
    fil_id bigint NOT NULL,
    fil_file_kind text NOT NULL,
    fil_storage_locator text NOT NULL,
    fil_original_name text NOT NULL,
    fil_mime_type text NOT NULL,
    fil_size_bytes bigint NOT NULL,
    fil_width integer,
    fil_height integer,
    fil_thumbnail_storage_locator text,
    fil_thumbnail_size_bytes bigint,
    fil_thumbnail_width integer,
    fil_thumbnail_height integer,
    CONSTRAINT fil_file_kind_domain CHECK ((fil_file_kind = ANY (ARRAY['image'::text, 'gpx'::text]))),
    CONSTRAINT fil_height_range CHECK (((fil_height IS NULL) OR (fil_height > 0))),
    CONSTRAINT fil_image_variants_ck CHECK (((fil_storage_locator !~~ 'uploads/%/thumbnail.webp'::text) AND (((num_nonnulls(fil_thumbnail_storage_locator, fil_thumbnail_size_bytes, fil_thumbnail_width, fil_thumbnail_height) = 0) AND (fil_storage_locator !~~ 'uploads/%/large.webp'::text)) OR ((num_nonnulls(fil_thumbnail_storage_locator, fil_thumbnail_size_bytes, fil_thumbnail_width, fil_thumbnail_height) = 4) AND (fil_file_kind = 'image'::text) AND (fil_mime_type = 'image/webp'::text) AND (fil_storage_locator ~ '^uploads/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/large[.]webp$'::text) AND (fil_thumbnail_storage_locator = regexp_replace(fil_storage_locator, '/large[.]webp$'::text, '/thumbnail.webp'::text)) AND ((fil_size_bytes >= 1) AND (fil_size_bytes <= 4194304)) AND (fil_width IS NOT NULL) AND ((fil_width >= 1) AND (fil_width <= 1920)) AND (fil_height IS NOT NULL) AND ((fil_height >= 1) AND (fil_height <= 1920)) AND ((fil_thumbnail_size_bytes >= 1) AND (fil_thumbnail_size_bytes <= 4194304)) AND ((fil_thumbnail_width >= 1) AND (fil_thumbnail_width <= 640)) AND ((fil_thumbnail_height >= 1) AND (fil_thumbnail_height <= 640)))))),
    CONSTRAINT fil_mime_type_nonblank CHECK ((fil_mime_type ~ '[^[:space:]]'::text)),
    CONSTRAINT fil_original_name_nonblank CHECK ((fil_original_name ~ '[^[:space:]]'::text)),
    CONSTRAINT fil_size_bytes_range CHECK ((fil_size_bytes >= 0)),
    CONSTRAINT fil_storage_locator_nonblank CHECK ((fil_storage_locator ~ '[^[:space:]]'::text)),
    CONSTRAINT fil_width_range CHECK (((fil_width IS NULL) OR (fil_width > 0)))
);


--
-- Name: files_fil_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.files ALTER COLUMN fil_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.files_fil_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: http_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.http_sessions (
    sid character varying CONSTRAINT http_sessions_sid_nn NOT NULL,
    sess json CONSTRAINT http_sessions_sess_nn NOT NULL,
    expire timestamp(6) without time zone CONSTRAINT http_sessions_expire_nn NOT NULL
);


--
-- Name: membership_periods; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.membership_periods (
    mpe_id bigint NOT NULL,
    mpe_mbr_id bigint NOT NULL,
    mpe_mrq_id bigint NOT NULL,
    mpe_plan text NOT NULL,
    mpe_start_date date NOT NULL,
    mpe_end_date date NOT NULL,
    CONSTRAINT mpe_dates_order CHECK ((mpe_start_date < mpe_end_date)),
    CONSTRAINT mpe_end_date_calendar CHECK ((EXTRACT(day FROM mpe_end_date) = (1)::numeric)),
    CONSTRAINT mpe_end_date_finite CHECK (isfinite(mpe_end_date)),
    CONSTRAINT mpe_plan_domain CHECK ((mpe_plan = ANY (ARRAY['monthly'::text, 'quarterly'::text, 'semiannual'::text, 'annual'::text]))),
    CONSTRAINT mpe_start_date_finite CHECK (isfinite(mpe_start_date))
);


--
-- Name: membership_periods_mpe_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.membership_periods ALTER COLUMN mpe_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.membership_periods_mpe_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: membership_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.membership_requests (
    mrq_id bigint NOT NULL,
    mrq_usr_id bigint NOT NULL,
    mrq_plan text NOT NULL,
    mrq_status text DEFAULT 'pending'::text NOT NULL,
    mrq_requested_at timestamp with time zone NOT NULL,
    mrq_confirmed_at timestamp with time zone,
    mrq_usr_confirmed_by_id bigint,
    mrq_conditions_version integer NOT NULL,
    mrq_accepted_version integer,
    mrq_conditions_updated_at timestamp with time zone,
    mrq_accepted_at timestamp with time zone,
    mrq_reference_date date,
    mrq_plan_months integer NOT NULL,
    mrq_plan_price_eur numeric(12,2) NOT NULL,
    mrq_monthly_price_eur numeric(12,2) NOT NULL,
    mrq_end_date date,
    mrq_estimated_amount_eur numeric(12,2),
    mrq_confirmed_amount_eur numeric(12,2),
    CONSTRAINT mrq_acceptance_pair CHECK (((mrq_accepted_version IS NULL) = (mrq_accepted_at IS NULL))),
    CONSTRAINT mrq_accepted_at_finite CHECK (((mrq_accepted_at IS NULL) OR isfinite(mrq_accepted_at))),
    CONSTRAINT mrq_accepted_version_range CHECK (((mrq_accepted_version IS NULL) OR ((mrq_accepted_version > 0) AND (mrq_accepted_version <= mrq_conditions_version)))),
    CONSTRAINT mrq_conditions_updated_at_finite CHECK (((mrq_conditions_updated_at IS NULL) OR isfinite(mrq_conditions_updated_at))),
    CONSTRAINT mrq_conditions_version_positive CHECK ((mrq_conditions_version > 0)),
    CONSTRAINT mrq_confirmation_chronology CHECK (((mrq_confirmed_at IS NULL) OR ((mrq_accepted_at IS NOT NULL) AND (mrq_confirmed_at >= mrq_requested_at) AND (mrq_confirmed_at >= mrq_accepted_at)))),
    CONSTRAINT mrq_confirmation_state CHECK ((((mrq_status = 'pending'::text) AND (mrq_confirmed_at IS NULL) AND (mrq_usr_confirmed_by_id IS NULL) AND (mrq_confirmed_amount_eur IS NULL)) OR ((mrq_status = 'confirmed'::text) AND (mrq_confirmed_at IS NOT NULL) AND (mrq_usr_confirmed_by_id IS NOT NULL) AND (mrq_confirmed_amount_eur IS NOT NULL) AND (mrq_accepted_version IS NOT NULL) AND (mrq_accepted_at IS NOT NULL) AND (mrq_reference_date IS NOT NULL) AND (mrq_end_date IS NOT NULL) AND (mrq_accepted_version = mrq_conditions_version)))),
    CONSTRAINT mrq_confirmed_amount_eur_range CHECK (((mrq_confirmed_amount_eur IS NULL) OR ((mrq_confirmed_amount_eur >= (0)::numeric) AND (mrq_confirmed_amount_eur < 'Infinity'::numeric)))),
    CONSTRAINT mrq_confirmed_at_finite CHECK (((mrq_confirmed_at IS NULL) OR isfinite(mrq_confirmed_at))),
    CONSTRAINT mrq_current_acceptance_time CHECK (((mrq_conditions_updated_at IS NULL) OR (mrq_accepted_version IS DISTINCT FROM mrq_conditions_version) OR ((mrq_accepted_at IS NOT NULL) AND (mrq_accepted_at >= mrq_conditions_updated_at)))),
    CONSTRAINT mrq_end_date_calendar CHECK (((mrq_end_date IS NULL) OR ((EXTRACT(day FROM mrq_end_date) = (1)::numeric) AND ((mrq_reference_date IS NULL) OR (mrq_end_date > mrq_reference_date))))),
    CONSTRAINT mrq_end_date_finite CHECK (((mrq_end_date IS NULL) OR isfinite(mrq_end_date))),
    CONSTRAINT mrq_estimated_amount_eur_range CHECK (((mrq_estimated_amount_eur IS NULL) OR ((mrq_estimated_amount_eur >= (0)::numeric) AND (mrq_estimated_amount_eur < 'Infinity'::numeric)))),
    CONSTRAINT mrq_monthly_price_eur_range CHECK (((mrq_monthly_price_eur > (0)::numeric) AND (mrq_monthly_price_eur < 'Infinity'::numeric))),
    CONSTRAINT mrq_plan_domain CHECK ((mrq_plan = ANY (ARRAY['monthly'::text, 'quarterly'::text, 'semiannual'::text, 'annual'::text]))),
    CONSTRAINT mrq_plan_duration CHECK ((((mrq_plan = 'monthly'::text) AND (mrq_plan_months = 1)) OR ((mrq_plan = 'quarterly'::text) AND (mrq_plan_months = 3)) OR ((mrq_plan = 'semiannual'::text) AND (mrq_plan_months = 6)) OR ((mrq_plan = 'annual'::text) AND (mrq_plan_months = 12)))),
    CONSTRAINT mrq_plan_price_eur_range CHECK (((mrq_plan_price_eur > (0)::numeric) AND (mrq_plan_price_eur < 'Infinity'::numeric))),
    CONSTRAINT mrq_reference_date_finite CHECK (((mrq_reference_date IS NULL) OR isfinite(mrq_reference_date))),
    CONSTRAINT mrq_requested_at_finite CHECK (isfinite(mrq_requested_at)),
    CONSTRAINT mrq_status_domain CHECK ((mrq_status = ANY (ARRAY['pending'::text, 'confirmed'::text]))),
    CONSTRAINT mrq_tariff_coherence CHECK ((mrq_plan_price_eur = ((mrq_plan_months)::numeric * mrq_monthly_price_eur)))
);


--
-- Name: membership_requests_mrq_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.membership_requests ALTER COLUMN mrq_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.membership_requests_mrq_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: memberships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.memberships (
    mbr_id bigint NOT NULL,
    mbr_usr_id bigint NOT NULL
);


--
-- Name: memberships_mbr_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.memberships ALTER COLUMN mbr_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.memberships_mbr_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: merchandise_product_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.merchandise_product_images (
    mpi_id bigint NOT NULL,
    mpi_mpr_id bigint NOT NULL,
    mpi_fil_id bigint NOT NULL,
    mpi_is_primary boolean NOT NULL,
    mpi_sort_order integer NOT NULL,
    CONSTRAINT mpi_sort_order_range CHECK ((mpi_sort_order >= 0))
);


--
-- Name: merchandise_product_images_mpi_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.merchandise_product_images ALTER COLUMN mpi_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.merchandise_product_images_mpi_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: merchandise_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.merchandise_products (
    mpr_id bigint NOT NULL,
    mpr_publication_status text DEFAULT 'draft'::text NOT NULL,
    mpr_name text,
    mpr_description text,
    mpr_category text,
    mpr_price_eur numeric(12,2),
    mpr_sizes_description text,
    mpr_colours_description text,
    mpr_features_description text,
    CONSTRAINT mpr_category_domain CHECK (((mpr_category IS NULL) OR (mpr_category = ANY (ARRAY['clothing'::text, 'accessories'::text, 'complements'::text, 'other'::text])))),
    CONSTRAINT mpr_colours_description_nonblank CHECK (((mpr_colours_description IS NULL) OR (mpr_colours_description ~ '[^[:space:]]'::text))),
    CONSTRAINT mpr_description_nonblank CHECK (((mpr_description IS NULL) OR (mpr_description ~ '[^[:space:]]'::text))),
    CONSTRAINT mpr_features_description_nonblank CHECK (((mpr_features_description IS NULL) OR (mpr_features_description ~ '[^[:space:]]'::text))),
    CONSTRAINT mpr_name_nonblank CHECK (((mpr_name IS NULL) OR (mpr_name ~ '[^[:space:]]'::text))),
    CONSTRAINT mpr_price_eur_range CHECK (((mpr_price_eur IS NULL) OR ((mpr_price_eur > (0)::numeric) AND (mpr_price_eur < 'Infinity'::numeric)))),
    CONSTRAINT mpr_publication_status_domain CHECK ((mpr_publication_status = ANY (ARRAY['draft'::text, 'published'::text, 'withdrawn'::text]))),
    CONSTRAINT mpr_published_fields CHECK (((mpr_publication_status <> 'published'::text) OR ((mpr_name IS NOT NULL) AND (mpr_description IS NOT NULL) AND (mpr_category IS NOT NULL) AND (mpr_price_eur IS NOT NULL)))),
    CONSTRAINT mpr_sizes_description_nonblank CHECK (((mpr_sizes_description IS NULL) OR (mpr_sizes_description ~ '[^[:space:]]'::text)))
);


--
-- Name: merchandise_products_mpr_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.merchandise_products ALTER COLUMN mpr_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.merchandise_products_mpr_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: operation_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.operation_records (
    orc_id bigint NOT NULL,
    orc_occurred_at timestamp with time zone NOT NULL,
    orc_operation_type text NOT NULL,
    orc_origin text NOT NULL,
    orc_usr_responsible_id bigint,
    orc_system_origin text,
    orc_usr_id bigint,
    orc_mbr_id bigint,
    orc_est_id bigint,
    orc_rte_id bigint,
    orc_evt_id bigint,
    orc_ord_id bigint,
    orc_pbl_id bigint,
    orc_mpr_id bigint,
    orc_rsv_id bigint,
    orc_cmv_id bigint,
    orc_change_summary text,
    orc_previous_values jsonb,
    orc_new_values jsonb,
    CONSTRAINT orc_change_summary_nonblank CHECK (((orc_change_summary IS NULL) OR (orc_change_summary ~ '[^[:space:]]'::text))),
    CONSTRAINT orc_new_values_object CHECK (((orc_new_values IS NULL) OR (jsonb_typeof(orc_new_values) = 'object'::text))),
    CONSTRAINT orc_occurred_at_finite CHECK (isfinite(orc_occurred_at)),
    CONSTRAINT orc_operation_principal CHECK ((((orc_operation_type = ANY (ARRAY['create'::text, 'update'::text])) AND (num_nonnulls(orc_est_id, orc_rte_id, orc_evt_id, orc_ord_id, orc_pbl_id, orc_mpr_id) = 1)) OR ((orc_operation_type = ANY (ARRAY['activate'::text, 'deactivate'::text])) AND (num_nonnulls(orc_usr_id, orc_est_id) = 1)) OR ((orc_operation_type = ANY (ARRAY['set_role'::text, 'clear_role'::text, 'set_manager'::text, 'clear_manager'::text])) AND (orc_usr_id IS NOT NULL)) OR ((orc_operation_type = 'confirm_membership'::text) AND (orc_mbr_id IS NOT NULL)) OR ((orc_operation_type = ANY (ARRAY['publish'::text, 'withdraw'::text])) AND (num_nonnulls(orc_rte_id, orc_evt_id, orc_ord_id, orc_mpr_id) = 1)) OR ((orc_operation_type = 'cancel'::text) AND (num_nonnulls(orc_evt_id, orc_ord_id, orc_pbl_id, orc_rsv_id) = 1)) OR ((orc_operation_type = ANY (ARRAY['credit_increase'::text, 'credit_decrease'::text, 'promotional_transfer'::text])) AND (orc_cmv_id IS NOT NULL)))),
    CONSTRAINT orc_operation_type_domain CHECK ((orc_operation_type = ANY (ARRAY['create'::text, 'update'::text, 'activate'::text, 'deactivate'::text, 'set_role'::text, 'clear_role'::text, 'set_manager'::text, 'clear_manager'::text, 'confirm_membership'::text, 'publish'::text, 'withdraw'::text, 'cancel'::text, 'credit_increase'::text, 'credit_decrease'::text, 'promotional_transfer'::text]))),
    CONSTRAINT orc_origin_actor CHECK ((((orc_origin = 'human'::text) AND (orc_usr_responsible_id IS NOT NULL) AND (orc_system_origin IS NULL)) OR ((orc_origin = 'system'::text) AND (orc_usr_responsible_id IS NULL) AND (orc_system_origin IS NOT NULL)))),
    CONSTRAINT orc_origin_domain CHECK ((orc_origin = ANY (ARRAY['human'::text, 'system'::text]))),
    CONSTRAINT orc_previous_values_object CHECK (((orc_previous_values IS NULL) OR (jsonb_typeof(orc_previous_values) = 'object'::text))),
    CONSTRAINT orc_principal_xor CHECK ((num_nonnulls(orc_usr_id, orc_mbr_id, orc_est_id, orc_rte_id, orc_evt_id, orc_ord_id, orc_pbl_id, orc_mpr_id, orc_rsv_id, orc_cmv_id) = 1)),
    CONSTRAINT orc_system_origin_nonblank CHECK (((orc_system_origin IS NULL) OR (orc_system_origin ~ '[^[:space:]]'::text)))
);


--
-- Name: operation_records_orc_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.operation_records ALTER COLUMN orc_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.operation_records_orc_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: organized_ride_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organized_ride_images (
    ori_id bigint NOT NULL,
    ori_ord_id bigint NOT NULL,
    ori_fil_id bigint NOT NULL,
    ori_is_primary boolean NOT NULL,
    ori_sort_order integer NOT NULL,
    CONSTRAINT ori_sort_order_range CHECK ((ori_sort_order >= 0))
);


--
-- Name: organized_ride_images_ori_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.organized_ride_images ALTER COLUMN ori_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.organized_ride_images_ori_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: organized_rides; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organized_rides (
    ord_id bigint NOT NULL,
    ord_est_id bigint NOT NULL,
    ord_rte_id bigint NOT NULL,
    ord_title text NOT NULL,
    ord_meeting_point text NOT NULL,
    ord_starts_at timestamp with time zone NOT NULL,
    ord_expected_end_at timestamp with time zone NOT NULL,
    ord_capacity integer NOT NULL,
    ord_credit_cost integer NOT NULL,
    ord_registration_starts_at timestamp with time zone NOT NULL,
    ord_registration_ends_at timestamp with time zone NOT NULL,
    ord_publication_status text NOT NULL,
    ord_cancelled boolean NOT NULL,
    ord_description text,
    ord_participation_conditions text,
    CONSTRAINT ord_capacity_range CHECK ((ord_capacity > 0)),
    CONSTRAINT ord_credit_cost_range CHECK ((ord_credit_cost >= 0)),
    CONSTRAINT ord_dates_order CHECK ((ord_starts_at < ord_expected_end_at)),
    CONSTRAINT ord_description_nonblank CHECK (((ord_description IS NULL) OR (ord_description ~ '[^[:space:]]'::text))),
    CONSTRAINT ord_expected_end_at_finite CHECK (isfinite(ord_expected_end_at)),
    CONSTRAINT ord_meeting_point_nonblank CHECK ((ord_meeting_point ~ '[^[:space:]]'::text)),
    CONSTRAINT ord_participation_conditions_nonblank CHECK (((ord_participation_conditions IS NULL) OR (ord_participation_conditions ~ '[^[:space:]]'::text))),
    CONSTRAINT ord_publication_status_domain CHECK ((ord_publication_status = ANY (ARRAY['unpublished'::text, 'published'::text, 'withdrawn'::text]))),
    CONSTRAINT ord_registration_ends_at_finite CHECK (isfinite(ord_registration_ends_at)),
    CONSTRAINT ord_registration_order CHECK (((ord_registration_starts_at < ord_registration_ends_at) AND (ord_registration_ends_at <= ord_starts_at))),
    CONSTRAINT ord_registration_starts_at_finite CHECK (isfinite(ord_registration_starts_at)),
    CONSTRAINT ord_starts_at_finite CHECK (isfinite(ord_starts_at)),
    CONSTRAINT ord_title_nonblank CHECK ((ord_title ~ '[^[:space:]]'::text))
);


--
-- Name: organized_rides_ord_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.organized_rides ALTER COLUMN ord_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.organized_rides_ord_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: parking_blocks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.parking_blocks (
    pbl_id bigint NOT NULL,
    pbl_est_id bigint NOT NULL,
    pbl_starts_at timestamp with time zone NOT NULL,
    pbl_ends_at timestamp with time zone NOT NULL,
    pbl_capacity integer NOT NULL,
    pbl_credit_cost integer NOT NULL,
    pbl_cancelled boolean NOT NULL,
    CONSTRAINT pbl_capacity_range CHECK ((pbl_capacity > 0)),
    CONSTRAINT pbl_credit_cost_range CHECK ((pbl_credit_cost >= 0)),
    CONSTRAINT pbl_dates_order CHECK ((pbl_starts_at < pbl_ends_at)),
    CONSTRAINT pbl_ends_at_finite CHECK (isfinite(pbl_ends_at)),
    CONSTRAINT pbl_starts_at_finite CHECK (isfinite(pbl_starts_at))
);


--
-- Name: parking_blocks_pbl_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.parking_blocks ALTER COLUMN pbl_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.parking_blocks_pbl_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: request_rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.request_rate_limits (
    counter text CONSTRAINT request_rate_limits_counter_nn NOT NULL,
    subject bytea CONSTRAINT request_rate_limits_subject_nn NOT NULL,
    events timestamp with time zone[] DEFAULT ARRAY[]::timestamp with time zone[] CONSTRAINT request_rate_limits_events_nn NOT NULL,
    CONSTRAINT request_rate_limits_counter_ck CHECK ((counter = ANY (ARRAY['registration_success_ip'::text, 'registration_failure_ip'::text, 'login_failure_ip'::text, 'login_failure_email'::text, 'recipient_lookup_ip'::text, 'recipient_lookup_actor'::text]))),
    CONSTRAINT request_rate_limits_events_ck CHECK (((COALESCE(array_ndims(events), 1) = 1) AND (COALESCE(array_lower(events, 1), 1) = 1) AND (array_position(events, NULL::timestamp with time zone) IS NULL) AND (cardinality(events) <=
CASE counter
    WHEN 'registration_success_ip'::text THEN 20
    WHEN 'login_failure_ip'::text THEN 30
    WHEN 'recipient_lookup_ip'::text THEN 30
    WHEN 'recipient_lookup_actor'::text THEN 20
    ELSE 10
END))),
    CONSTRAINT request_rate_limits_subject_ck CHECK ((octet_length(subject) = 32))
);


--
-- Name: reservations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reservations (
    rsv_id bigint NOT NULL,
    rsv_usr_id bigint NOT NULL,
    rsv_evt_id bigint,
    rsv_ord_id bigint,
    rsv_pbl_id bigint,
    rsv_est_historical_id bigint NOT NULL,
    rsv_confirmed_at timestamp with time zone NOT NULL,
    rsv_status text NOT NULL,
    rsv_credits_spent integer NOT NULL,
    rsv_cancelled_at timestamp with time zone,
    rsv_cancellation_origin text,
    rsv_usr_cancelled_by_id bigint,
    rsv_cancellation_reason text,
    CONSTRAINT rsv_cancellation_actor CHECK (((rsv_cancellation_origin IS NULL) OR ((rsv_cancellation_origin = 'user'::text) AND (rsv_usr_cancelled_by_id IS NOT NULL) AND (rsv_usr_cancelled_by_id = rsv_usr_id)) OR ((rsv_cancellation_origin = 'administrative'::text) AND (rsv_usr_cancelled_by_id IS NOT NULL)) OR ((rsv_cancellation_origin = ANY (ARRAY['resource_cancellation'::text, 'account_deactivation'::text])) AND (rsv_usr_cancelled_by_id IS NULL)))),
    CONSTRAINT rsv_cancellation_origin_domain CHECK (((rsv_cancellation_origin IS NULL) OR (rsv_cancellation_origin = ANY (ARRAY['user'::text, 'administrative'::text, 'resource_cancellation'::text, 'account_deactivation'::text])))),
    CONSTRAINT rsv_cancellation_reason_nonblank CHECK (((rsv_cancellation_reason IS NULL) OR (rsv_cancellation_reason ~ '[^[:space:]]'::text))),
    CONSTRAINT rsv_cancellation_state CHECK ((((rsv_status = 'confirmed'::text) AND (rsv_cancelled_at IS NULL) AND (rsv_cancellation_origin IS NULL) AND (rsv_usr_cancelled_by_id IS NULL) AND (rsv_cancellation_reason IS NULL)) OR ((rsv_status = 'cancelled'::text) AND (rsv_cancelled_at IS NOT NULL) AND (rsv_cancellation_origin IS NOT NULL) AND (rsv_cancelled_at >= rsv_confirmed_at)))),
    CONSTRAINT rsv_cancelled_at_finite CHECK (((rsv_cancelled_at IS NULL) OR isfinite(rsv_cancelled_at))),
    CONSTRAINT rsv_confirmed_at_finite CHECK (isfinite(rsv_confirmed_at)),
    CONSTRAINT rsv_credits_spent_range CHECK ((rsv_credits_spent >= 0)),
    CONSTRAINT rsv_resource_xor CHECK ((num_nonnulls(rsv_evt_id, rsv_ord_id, rsv_pbl_id) = 1)),
    CONSTRAINT rsv_status_domain CHECK ((rsv_status = ANY (ARRAY['confirmed'::text, 'cancelled'::text])))
);


--
-- Name: reservations_rsv_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.reservations ALTER COLUMN rsv_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.reservations_rsv_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: route_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.route_images (
    rti_id bigint NOT NULL,
    rti_rte_id bigint NOT NULL,
    rti_fil_id bigint NOT NULL,
    rti_is_primary boolean NOT NULL,
    rti_sort_order integer NOT NULL,
    CONSTRAINT rti_sort_order_range CHECK ((rti_sort_order >= 0))
);


--
-- Name: route_images_rti_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.route_images ALTER COLUMN rti_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.route_images_rti_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: route_points; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.route_points (
    rpt_id bigint NOT NULL,
    rpt_rte_id bigint NOT NULL,
    rpt_sort_order integer NOT NULL,
    rpt_point_role text NOT NULL,
    rpt_est_id bigint,
    rpt_name text,
    rpt_latitude numeric(9,6) NOT NULL,
    rpt_longitude numeric(9,6) NOT NULL,
    CONSTRAINT rpt_latitude_range CHECK (((rpt_latitude >= ('-90'::integer)::numeric) AND (rpt_latitude <= (90)::numeric))),
    CONSTRAINT rpt_longitude_range CHECK (((rpt_longitude >= ('-180'::integer)::numeric) AND (rpt_longitude <= (180)::numeric))),
    CONSTRAINT rpt_name_nonblank CHECK (((rpt_name IS NULL) OR (rpt_name ~ '[^[:space:]]'::text))),
    CONSTRAINT rpt_point_role_domain CHECK ((rpt_point_role = ANY (ARRAY['departure'::text, 'intermediate'::text, 'arrival'::text])))
);


--
-- Name: route_points_rpt_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.route_points ALTER COLUMN rpt_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.route_points_rpt_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: routes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.routes (
    rte_id bigint NOT NULL,
    rte_name text NOT NULL,
    rte_difficulty text NOT NULL,
    rte_route_type text NOT NULL,
    rte_publication_status text NOT NULL,
    rte_short_description text,
    rte_full_description text,
    rte_geographic_area text,
    rte_estimated_duration integer,
    rte_approximate_distance numeric(10,2),
    rte_offroad_percentage numeric,
    rte_est_origin_id bigint,
    rte_est_responsible_id bigint,
    rte_fil_gpx_id bigint,
    CONSTRAINT rte_difficulty_domain CHECK ((rte_difficulty = ANY (ARRAY['easy'::text, 'medium'::text, 'difficult'::text]))),
    CONSTRAINT rte_distance_range CHECK (((rte_approximate_distance IS NULL) OR ((rte_approximate_distance >= (0)::numeric) AND (rte_approximate_distance < 'Infinity'::numeric)))),
    CONSTRAINT rte_duration_range CHECK (((rte_estimated_duration IS NULL) OR (rte_estimated_duration > 0))),
    CONSTRAINT rte_full_description_nonblank CHECK (((rte_full_description IS NULL) OR (rte_full_description ~ '[^[:space:]]'::text))),
    CONSTRAINT rte_geographic_area_nonblank CHECK (((rte_geographic_area IS NULL) OR (rte_geographic_area ~ '[^[:space:]]'::text))),
    CONSTRAINT rte_local_responsibility CHECK (((rte_est_responsible_id IS NULL) OR ((rte_est_origin_id IS NOT NULL) AND (rte_est_responsible_id = rte_est_origin_id)))),
    CONSTRAINT rte_name_nonblank CHECK ((rte_name ~ '[^[:space:]]'::text)),
    CONSTRAINT rte_offroad_range CHECK (((rte_offroad_percentage IS NULL) OR ((rte_offroad_percentage >= (0)::numeric) AND (rte_offroad_percentage <= (100)::numeric)))),
    CONSTRAINT rte_publication_central CHECK (((rte_publication_status = 'unpublished'::text) OR (rte_est_responsible_id IS NULL))),
    CONSTRAINT rte_publication_status_domain CHECK ((rte_publication_status = ANY (ARRAY['unpublished'::text, 'published'::text, 'withdrawn'::text]))),
    CONSTRAINT rte_route_type_domain CHECK ((rte_route_type = ANY (ARRAY['circular'::text, 'linear'::text]))),
    CONSTRAINT rte_short_description_nonblank CHECK (((rte_short_description IS NULL) OR (rte_short_description ~ '[^[:space:]]'::text)))
);


--
-- Name: routes_rte_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.routes ALTER COLUMN rte_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.routes_rte_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schema_migrations (
    version character varying NOT NULL
);


--
-- Name: service_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_types (
    stp_id bigint NOT NULL,
    stp_name text NOT NULL,
    CONSTRAINT stp_name_no_outer_whitespace CHECK ((stp_name !~ '^[[:space:]]|[[:space:]]$'::text)),
    CONSTRAINT stp_name_nonblank CHECK ((stp_name ~ '[^[:space:]]'::text))
);


--
-- Name: service_types_stp_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.service_types ALTER COLUMN stp_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.service_types_stp_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    usr_id bigint NOT NULL,
    usr_name text NOT NULL,
    usr_last_name text NOT NULL,
    usr_phone text NOT NULL,
    usr_email text NOT NULL,
    usr_password_hash text NOT NULL,
    usr_active boolean DEFAULT true NOT NULL,
    usr_administrative_role text,
    usr_est_managed_id bigint,
    CONSTRAINT usr_administrative_role_domain CHECK (((usr_administrative_role IS NULL) OR (usr_administrative_role = ANY (ARRAY['establishment_manager'::text, 'general_administrator'::text])))),
    CONSTRAINT usr_email_no_outer_whitespace CHECK ((usr_email !~ '^[[:space:]]|[[:space:]]$'::text)),
    CONSTRAINT usr_email_nonblank CHECK ((usr_email ~ '[^[:space:]]'::text)),
    CONSTRAINT usr_last_name_nonblank CHECK ((usr_last_name ~ '[^[:space:]]'::text)),
    CONSTRAINT usr_managed_establishment_role CHECK (((usr_est_managed_id IS NULL) OR (NOT (usr_administrative_role IS DISTINCT FROM 'establishment_manager'::text)))),
    CONSTRAINT usr_name_nonblank CHECK ((usr_name ~ '[^[:space:]]'::text)),
    CONSTRAINT usr_password_hash_nonblank CHECK ((usr_password_hash ~ '[^[:space:]]'::text)),
    CONSTRAINT usr_phone_nonblank CHECK ((usr_phone ~ '[^[:space:]]'::text))
);


--
-- Name: users_usr_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.users ALTER COLUMN usr_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.users_usr_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: credit_accounts cac_est_id_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_accounts
    ADD CONSTRAINT cac_est_id_uq UNIQUE (cac_est_id);


--
-- Name: credit_accounts cac_usr_id_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_accounts
    ADD CONSTRAINT cac_usr_id_uq UNIQUE (cac_usr_id);


--
-- Name: credit_accounts credit_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_accounts
    ADD CONSTRAINT credit_accounts_pkey PRIMARY KEY (cac_id);


--
-- Name: credit_movements credit_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_movements
    ADD CONSTRAINT credit_movements_pkey PRIMARY KEY (cmv_id);


--
-- Name: establishment_images esi_content_file_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishment_images
    ADD CONSTRAINT esi_content_file_uq UNIQUE (esi_est_id, esi_fil_id);


--
-- Name: establishment_images esi_content_position_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishment_images
    ADD CONSTRAINT esi_content_position_uq UNIQUE (esi_est_id, esi_sort_order);


--
-- Name: establishment_images establishment_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishment_images
    ADD CONSTRAINT establishment_images_pkey PRIMARY KEY (esi_id);


--
-- Name: establishment_services establishment_services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishment_services
    ADD CONSTRAINT establishment_services_pkey PRIMARY KEY (esv_id);


--
-- Name: establishments establishments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishments
    ADD CONSTRAINT establishments_pkey PRIMARY KEY (est_id);


--
-- Name: event_images event_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_images
    ADD CONSTRAINT event_images_pkey PRIMARY KEY (evi_id);


--
-- Name: events events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (evt_id);


--
-- Name: event_images evi_content_file_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_images
    ADD CONSTRAINT evi_content_file_uq UNIQUE (evi_evt_id, evi_fil_id);


--
-- Name: event_images evi_content_position_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_images
    ADD CONSTRAINT evi_content_position_uq UNIQUE (evi_evt_id, evi_sort_order);


--
-- Name: files fil_storage_locator_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.files
    ADD CONSTRAINT fil_storage_locator_uq UNIQUE (fil_storage_locator);


--
-- Name: files fil_thumbnail_storage_locator_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.files
    ADD CONSTRAINT fil_thumbnail_storage_locator_uq UNIQUE (fil_thumbnail_storage_locator);


--
-- Name: files files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.files
    ADD CONSTRAINT files_pkey PRIMARY KEY (fil_id);


--
-- Name: http_sessions http_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.http_sessions
    ADD CONSTRAINT http_sessions_pkey PRIMARY KEY (sid);


--
-- Name: memberships mbr_usr_id_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT mbr_usr_id_uq UNIQUE (mbr_usr_id);


--
-- Name: membership_periods membership_periods_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.membership_periods
    ADD CONSTRAINT membership_periods_pkey PRIMARY KEY (mpe_id);


--
-- Name: membership_requests membership_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.membership_requests
    ADD CONSTRAINT membership_requests_pkey PRIMARY KEY (mrq_id);


--
-- Name: memberships memberships_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_pkey PRIMARY KEY (mbr_id);


--
-- Name: merchandise_product_images merchandise_product_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.merchandise_product_images
    ADD CONSTRAINT merchandise_product_images_pkey PRIMARY KEY (mpi_id);


--
-- Name: merchandise_products merchandise_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.merchandise_products
    ADD CONSTRAINT merchandise_products_pkey PRIMARY KEY (mpr_id);


--
-- Name: membership_periods mpe_mrq_id_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.membership_periods
    ADD CONSTRAINT mpe_mrq_id_uq UNIQUE (mpe_mrq_id);


--
-- Name: membership_periods mpe_no_overlap; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.membership_periods
    ADD CONSTRAINT mpe_no_overlap EXCLUDE USING gist (mpe_mbr_id WITH =, daterange(mpe_start_date, mpe_end_date, '[)'::text) WITH &&);


--
-- Name: merchandise_product_images mpi_content_file_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.merchandise_product_images
    ADD CONSTRAINT mpi_content_file_uq UNIQUE (mpi_mpr_id, mpi_fil_id);


--
-- Name: merchandise_product_images mpi_content_position_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.merchandise_product_images
    ADD CONSTRAINT mpi_content_position_uq UNIQUE (mpi_mpr_id, mpi_sort_order);


--
-- Name: operation_records operation_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT operation_records_pkey PRIMARY KEY (orc_id);


--
-- Name: organized_ride_images organized_ride_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organized_ride_images
    ADD CONSTRAINT organized_ride_images_pkey PRIMARY KEY (ori_id);


--
-- Name: organized_rides organized_rides_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organized_rides
    ADD CONSTRAINT organized_rides_pkey PRIMARY KEY (ord_id);


--
-- Name: organized_ride_images ori_content_file_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organized_ride_images
    ADD CONSTRAINT ori_content_file_uq UNIQUE (ori_ord_id, ori_fil_id);


--
-- Name: organized_ride_images ori_content_position_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organized_ride_images
    ADD CONSTRAINT ori_content_position_uq UNIQUE (ori_ord_id, ori_sort_order);


--
-- Name: parking_blocks parking_blocks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parking_blocks
    ADD CONSTRAINT parking_blocks_pkey PRIMARY KEY (pbl_id);


--
-- Name: parking_blocks pbl_no_active_overlap; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parking_blocks
    ADD CONSTRAINT pbl_no_active_overlap EXCLUDE USING gist (pbl_est_id WITH =, tstzrange(pbl_starts_at, pbl_ends_at, '[)'::text) WITH &&) WHERE ((pbl_cancelled = false));


--
-- Name: request_rate_limits request_rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_rate_limits
    ADD CONSTRAINT request_rate_limits_pkey PRIMARY KEY (counter, subject);


--
-- Name: reservations reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT reservations_pkey PRIMARY KEY (rsv_id);


--
-- Name: route_images route_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_images
    ADD CONSTRAINT route_images_pkey PRIMARY KEY (rti_id);


--
-- Name: route_points route_points_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_points
    ADD CONSTRAINT route_points_pkey PRIMARY KEY (rpt_id);


--
-- Name: routes routes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.routes
    ADD CONSTRAINT routes_pkey PRIMARY KEY (rte_id);


--
-- Name: route_points rpt_route_position_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_points
    ADD CONSTRAINT rpt_route_position_uq UNIQUE (rpt_rte_id, rpt_sort_order);


--
-- Name: route_images rti_content_file_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_images
    ADD CONSTRAINT rti_content_file_uq UNIQUE (rti_rte_id, rti_fil_id);


--
-- Name: route_images rti_content_position_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_images
    ADD CONSTRAINT rti_content_position_uq UNIQUE (rti_rte_id, rti_sort_order);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: service_types service_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_types
    ADD CONSTRAINT service_types_pkey PRIMARY KEY (stp_id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (usr_id);


--
-- Name: cmv_account_history_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cmv_account_history_idx ON public.credit_movements USING btree (cmv_cac_id, cmv_occurred_at DESC, cmv_id DESC);


--
-- Name: cmv_allocations_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cmv_allocations_idx ON public.credit_movements USING btree (cmv_cac_id, cmv_allocation_month) WHERE (cmv_operation_type = 'membership_allocation'::text);


--
-- Name: cmv_original_refund_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX cmv_original_refund_uq ON public.credit_movements USING btree (cmv_cmv_original_consumption_id) WHERE (cmv_operation_type = 'reservation_refund'::text);


--
-- Name: cmv_reservation_consumption_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX cmv_reservation_consumption_uq ON public.credit_movements USING btree (cmv_rsv_id) WHERE (cmv_operation_type = 'reservation_consumption'::text);


--
-- Name: cmv_reservation_refund_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX cmv_reservation_refund_uq ON public.credit_movements USING btree (cmv_rsv_id) WHERE (cmv_operation_type = 'reservation_refund'::text);


--
-- Name: cmv_transfer_direction_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX cmv_transfer_direction_uq ON public.credit_movements USING btree (cmv_transfer_operation_id, cmv_direction) WHERE (cmv_operation_type = 'promotional_transfer'::text);


--
-- Name: esi_file_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX esi_file_idx ON public.establishment_images USING btree (esi_fil_id);


--
-- Name: esi_primary_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX esi_primary_uq ON public.establishment_images USING btree (esi_est_id) WHERE (esi_is_primary = true);


--
-- Name: esv_establishment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX esv_establishment_idx ON public.establishment_services USING btree (esv_est_id, esv_id);


--
-- Name: evi_file_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evi_file_idx ON public.event_images USING btree (evi_fil_id);


--
-- Name: evi_primary_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX evi_primary_uq ON public.event_images USING btree (evi_evt_id) WHERE (evi_is_primary = true);


--
-- Name: evt_establishment_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX evt_establishment_time_idx ON public.events USING btree (evt_est_id, evt_starts_at, evt_id);


--
-- Name: http_sessions_expire_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX http_sessions_expire_idx ON public.http_sessions USING btree (expire);


--
-- Name: mpi_file_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX mpi_file_idx ON public.merchandise_product_images USING btree (mpi_fil_id);


--
-- Name: mpi_primary_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX mpi_primary_uq ON public.merchandise_product_images USING btree (mpi_mpr_id) WHERE (mpi_is_primary = true);


--
-- Name: mpr_published_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX mpr_published_category_idx ON public.merchandise_products USING btree (mpr_category, mpr_id) WHERE (mpr_publication_status = 'published'::text);


--
-- Name: mrq_pending_user_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX mrq_pending_user_uq ON public.membership_requests USING btree (mrq_usr_id) WHERE (mrq_status = 'pending'::text);


--
-- Name: orc_chronology_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orc_chronology_idx ON public.operation_records USING btree (orc_occurred_at DESC, orc_id DESC);


--
-- Name: ord_establishment_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ord_establishment_time_idx ON public.organized_rides USING btree (ord_est_id, ord_starts_at, ord_id);


--
-- Name: ord_route_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ord_route_idx ON public.organized_rides USING btree (ord_rte_id, ord_id);


--
-- Name: ori_file_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ori_file_idx ON public.organized_ride_images USING btree (ori_fil_id);


--
-- Name: ori_primary_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ori_primary_uq ON public.organized_ride_images USING btree (ori_ord_id) WHERE (ori_is_primary = true);


--
-- Name: pbl_establishment_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pbl_establishment_time_idx ON public.parking_blocks USING btree (pbl_est_id, pbl_starts_at, pbl_id);


--
-- Name: rpt_arrival_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rpt_arrival_uq ON public.route_points USING btree (rpt_rte_id) WHERE (rpt_point_role = 'arrival'::text);


--
-- Name: rpt_departure_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rpt_departure_uq ON public.route_points USING btree (rpt_rte_id) WHERE (rpt_point_role = 'departure'::text);


--
-- Name: rsv_confirmed_event_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rsv_confirmed_event_uq ON public.reservations USING btree (rsv_usr_id, rsv_evt_id) WHERE ((rsv_status = 'confirmed'::text) AND (rsv_evt_id IS NOT NULL));


--
-- Name: rsv_confirmed_parking_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rsv_confirmed_parking_uq ON public.reservations USING btree (rsv_usr_id, rsv_pbl_id) WHERE ((rsv_status = 'confirmed'::text) AND (rsv_pbl_id IS NOT NULL));


--
-- Name: rsv_confirmed_ride_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rsv_confirmed_ride_uq ON public.reservations USING btree (rsv_usr_id, rsv_ord_id) WHERE ((rsv_status = 'confirmed'::text) AND (rsv_ord_id IS NOT NULL));


--
-- Name: rsv_evt_resource_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rsv_evt_resource_idx ON public.reservations USING btree (rsv_evt_id, rsv_status, rsv_id) WHERE (rsv_evt_id IS NOT NULL);


--
-- Name: rsv_ord_resource_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rsv_ord_resource_idx ON public.reservations USING btree (rsv_ord_id, rsv_status, rsv_id) WHERE (rsv_ord_id IS NOT NULL);


--
-- Name: rsv_pbl_resource_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rsv_pbl_resource_idx ON public.reservations USING btree (rsv_pbl_id, rsv_status, rsv_id) WHERE (rsv_pbl_id IS NOT NULL);


--
-- Name: rsv_user_history_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rsv_user_history_idx ON public.reservations USING btree (rsv_usr_id, rsv_confirmed_at DESC, rsv_id DESC);


--
-- Name: rte_catalogue_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rte_catalogue_idx ON public.routes USING btree (rte_publication_status, rte_id);


--
-- Name: rte_origin_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rte_origin_idx ON public.routes USING btree (rte_est_origin_id, rte_id) WHERE (rte_est_origin_id IS NOT NULL);


--
-- Name: rte_responsibility_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rte_responsibility_idx ON public.routes USING btree (rte_est_responsible_id, rte_id) WHERE (rte_est_responsible_id IS NOT NULL);


--
-- Name: rti_file_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rti_file_idx ON public.route_images USING btree (rti_fil_id);


--
-- Name: rti_primary_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rti_primary_uq ON public.route_images USING btree (rti_rte_id) WHERE (rti_is_primary = true);


--
-- Name: stp_name_normalized_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX stp_name_normalized_uq ON public.service_types USING btree (lower(btrim(stp_name)));


--
-- Name: usr_email_normalized_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX usr_email_normalized_uq ON public.users USING btree (lower(btrim(usr_email)));


--
-- Name: credit_accounts cac_est_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_accounts
    ADD CONSTRAINT cac_est_id_fk FOREIGN KEY (cac_est_id) REFERENCES public.establishments(est_id);


--
-- Name: credit_accounts cac_usr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_accounts
    ADD CONSTRAINT cac_usr_id_fk FOREIGN KEY (cac_usr_id) REFERENCES public.users(usr_id);


--
-- Name: credit_movements cmv_cac_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_movements
    ADD CONSTRAINT cmv_cac_id_fk FOREIGN KEY (cmv_cac_id) REFERENCES public.credit_accounts(cac_id);


--
-- Name: credit_movements cmv_cmv_original_consumption_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_movements
    ADD CONSTRAINT cmv_cmv_original_consumption_id_fk FOREIGN KEY (cmv_cmv_original_consumption_id) REFERENCES public.credit_movements(cmv_id);


--
-- Name: credit_movements cmv_mpe_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_movements
    ADD CONSTRAINT cmv_mpe_id_fk FOREIGN KEY (cmv_mpe_id) REFERENCES public.membership_periods(mpe_id);


--
-- Name: credit_movements cmv_rsv_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_movements
    ADD CONSTRAINT cmv_rsv_id_fk FOREIGN KEY (cmv_rsv_id) REFERENCES public.reservations(rsv_id);


--
-- Name: credit_movements cmv_usr_responsible_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_movements
    ADD CONSTRAINT cmv_usr_responsible_id_fk FOREIGN KEY (cmv_usr_responsible_id) REFERENCES public.users(usr_id);


--
-- Name: establishment_images esi_est_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishment_images
    ADD CONSTRAINT esi_est_id_fk FOREIGN KEY (esi_est_id) REFERENCES public.establishments(est_id);


--
-- Name: establishment_images esi_fil_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishment_images
    ADD CONSTRAINT esi_fil_id_fk FOREIGN KEY (esi_fil_id) REFERENCES public.files(fil_id);


--
-- Name: establishment_services esv_est_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishment_services
    ADD CONSTRAINT esv_est_id_fk FOREIGN KEY (esv_est_id) REFERENCES public.establishments(est_id);


--
-- Name: establishment_services esv_stp_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.establishment_services
    ADD CONSTRAINT esv_stp_id_fk FOREIGN KEY (esv_stp_id) REFERENCES public.service_types(stp_id);


--
-- Name: event_images evi_evt_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_images
    ADD CONSTRAINT evi_evt_id_fk FOREIGN KEY (evi_evt_id) REFERENCES public.events(evt_id);


--
-- Name: event_images evi_fil_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_images
    ADD CONSTRAINT evi_fil_id_fk FOREIGN KEY (evi_fil_id) REFERENCES public.files(fil_id);


--
-- Name: events evt_est_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT evt_est_id_fk FOREIGN KEY (evt_est_id) REFERENCES public.establishments(est_id);


--
-- Name: memberships mbr_usr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT mbr_usr_id_fk FOREIGN KEY (mbr_usr_id) REFERENCES public.users(usr_id);


--
-- Name: membership_periods mpe_mbr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.membership_periods
    ADD CONSTRAINT mpe_mbr_id_fk FOREIGN KEY (mpe_mbr_id) REFERENCES public.memberships(mbr_id);


--
-- Name: membership_periods mpe_mrq_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.membership_periods
    ADD CONSTRAINT mpe_mrq_id_fk FOREIGN KEY (mpe_mrq_id) REFERENCES public.membership_requests(mrq_id);


--
-- Name: merchandise_product_images mpi_fil_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.merchandise_product_images
    ADD CONSTRAINT mpi_fil_id_fk FOREIGN KEY (mpi_fil_id) REFERENCES public.files(fil_id);


--
-- Name: merchandise_product_images mpi_mpr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.merchandise_product_images
    ADD CONSTRAINT mpi_mpr_id_fk FOREIGN KEY (mpi_mpr_id) REFERENCES public.merchandise_products(mpr_id);


--
-- Name: membership_requests mrq_usr_confirmed_by_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.membership_requests
    ADD CONSTRAINT mrq_usr_confirmed_by_id_fk FOREIGN KEY (mrq_usr_confirmed_by_id) REFERENCES public.users(usr_id);


--
-- Name: membership_requests mrq_usr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.membership_requests
    ADD CONSTRAINT mrq_usr_id_fk FOREIGN KEY (mrq_usr_id) REFERENCES public.users(usr_id);


--
-- Name: operation_records orc_cmv_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_cmv_id_fk FOREIGN KEY (orc_cmv_id) REFERENCES public.credit_movements(cmv_id);


--
-- Name: operation_records orc_est_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_est_id_fk FOREIGN KEY (orc_est_id) REFERENCES public.establishments(est_id);


--
-- Name: operation_records orc_evt_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_evt_id_fk FOREIGN KEY (orc_evt_id) REFERENCES public.events(evt_id);


--
-- Name: operation_records orc_mbr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_mbr_id_fk FOREIGN KEY (orc_mbr_id) REFERENCES public.memberships(mbr_id);


--
-- Name: operation_records orc_mpr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_mpr_id_fk FOREIGN KEY (orc_mpr_id) REFERENCES public.merchandise_products(mpr_id);


--
-- Name: operation_records orc_ord_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_ord_id_fk FOREIGN KEY (orc_ord_id) REFERENCES public.organized_rides(ord_id);


--
-- Name: operation_records orc_pbl_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_pbl_id_fk FOREIGN KEY (orc_pbl_id) REFERENCES public.parking_blocks(pbl_id);


--
-- Name: operation_records orc_rsv_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_rsv_id_fk FOREIGN KEY (orc_rsv_id) REFERENCES public.reservations(rsv_id);


--
-- Name: operation_records orc_rte_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_rte_id_fk FOREIGN KEY (orc_rte_id) REFERENCES public.routes(rte_id);


--
-- Name: operation_records orc_usr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_usr_id_fk FOREIGN KEY (orc_usr_id) REFERENCES public.users(usr_id);


--
-- Name: operation_records orc_usr_responsible_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_records
    ADD CONSTRAINT orc_usr_responsible_id_fk FOREIGN KEY (orc_usr_responsible_id) REFERENCES public.users(usr_id);


--
-- Name: organized_rides ord_est_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organized_rides
    ADD CONSTRAINT ord_est_id_fk FOREIGN KEY (ord_est_id) REFERENCES public.establishments(est_id);


--
-- Name: organized_rides ord_rte_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organized_rides
    ADD CONSTRAINT ord_rte_id_fk FOREIGN KEY (ord_rte_id) REFERENCES public.routes(rte_id);


--
-- Name: organized_ride_images ori_fil_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organized_ride_images
    ADD CONSTRAINT ori_fil_id_fk FOREIGN KEY (ori_fil_id) REFERENCES public.files(fil_id);


--
-- Name: organized_ride_images ori_ord_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organized_ride_images
    ADD CONSTRAINT ori_ord_id_fk FOREIGN KEY (ori_ord_id) REFERENCES public.organized_rides(ord_id);


--
-- Name: parking_blocks pbl_est_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parking_blocks
    ADD CONSTRAINT pbl_est_id_fk FOREIGN KEY (pbl_est_id) REFERENCES public.establishments(est_id);


--
-- Name: route_points rpt_est_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_points
    ADD CONSTRAINT rpt_est_id_fk FOREIGN KEY (rpt_est_id) REFERENCES public.establishments(est_id);


--
-- Name: route_points rpt_rte_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_points
    ADD CONSTRAINT rpt_rte_id_fk FOREIGN KEY (rpt_rte_id) REFERENCES public.routes(rte_id);


--
-- Name: reservations rsv_est_historical_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT rsv_est_historical_id_fk FOREIGN KEY (rsv_est_historical_id) REFERENCES public.establishments(est_id);


--
-- Name: reservations rsv_evt_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT rsv_evt_id_fk FOREIGN KEY (rsv_evt_id) REFERENCES public.events(evt_id);


--
-- Name: reservations rsv_ord_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT rsv_ord_id_fk FOREIGN KEY (rsv_ord_id) REFERENCES public.organized_rides(ord_id);


--
-- Name: reservations rsv_pbl_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT rsv_pbl_id_fk FOREIGN KEY (rsv_pbl_id) REFERENCES public.parking_blocks(pbl_id);


--
-- Name: reservations rsv_usr_cancelled_by_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT rsv_usr_cancelled_by_id_fk FOREIGN KEY (rsv_usr_cancelled_by_id) REFERENCES public.users(usr_id);


--
-- Name: reservations rsv_usr_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT rsv_usr_id_fk FOREIGN KEY (rsv_usr_id) REFERENCES public.users(usr_id);


--
-- Name: routes rte_est_origin_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.routes
    ADD CONSTRAINT rte_est_origin_id_fk FOREIGN KEY (rte_est_origin_id) REFERENCES public.establishments(est_id);


--
-- Name: routes rte_est_responsible_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.routes
    ADD CONSTRAINT rte_est_responsible_id_fk FOREIGN KEY (rte_est_responsible_id) REFERENCES public.establishments(est_id);


--
-- Name: routes rte_fil_gpx_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.routes
    ADD CONSTRAINT rte_fil_gpx_id_fk FOREIGN KEY (rte_fil_gpx_id) REFERENCES public.files(fil_id);


--
-- Name: route_images rti_fil_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_images
    ADD CONSTRAINT rti_fil_id_fk FOREIGN KEY (rti_fil_id) REFERENCES public.files(fil_id);


--
-- Name: route_images rti_rte_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.route_images
    ADD CONSTRAINT rti_rte_id_fk FOREIGN KEY (rti_rte_id) REFERENCES public.routes(rte_id);


--
-- Name: users usr_est_managed_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT usr_est_managed_id_fk FOREIGN KEY (usr_est_managed_id) REFERENCES public.establishments(est_id);


--
-- PostgreSQL database dump complete
--

\unrestrict dbmate


--
-- Dbmate schema migrations
--

INSERT INTO public.schema_migrations (version) VALUES
    ('20261105195930'),
    ('20261108101921'),
    ('20261108185602'),
    ('20261110133000'),
    ('20261122000000');
