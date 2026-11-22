-- migrate:up
ALTER TABLE public.files
    ADD COLUMN fil_thumbnail_storage_locator TEXT,
    ADD COLUMN fil_thumbnail_size_bytes BIGINT,
    ADD COLUMN fil_thumbnail_width INTEGER,
    ADD COLUMN fil_thumbnail_height INTEGER,
    ADD CONSTRAINT fil_thumbnail_storage_locator_uq UNIQUE (fil_thumbnail_storage_locator),
    ADD CONSTRAINT fil_image_variants_ck CHECK (
        fil_storage_locator NOT LIKE 'uploads/%/thumbnail.webp'
        AND (
            (num_nonnulls(fil_thumbnail_storage_locator, fil_thumbnail_size_bytes, fil_thumbnail_width, fil_thumbnail_height) = 0
                AND fil_storage_locator NOT LIKE 'uploads/%/large.webp')
            OR
            (num_nonnulls(fil_thumbnail_storage_locator, fil_thumbnail_size_bytes, fil_thumbnail_width, fil_thumbnail_height) = 4
                AND fil_file_kind = 'image'
                AND fil_mime_type = 'image/webp'
                AND fil_storage_locator ~ '^uploads/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/large[.]webp$'
                AND fil_thumbnail_storage_locator = regexp_replace(fil_storage_locator, '/large[.]webp$', '/thumbnail.webp')
                AND fil_size_bytes BETWEEN 1 AND 4194304
                AND fil_width IS NOT NULL AND fil_width BETWEEN 1 AND 1920
                AND fil_height IS NOT NULL AND fil_height BETWEEN 1 AND 1920
                AND fil_thumbnail_size_bytes BETWEEN 1 AND 4194304
                AND fil_thumbnail_width BETWEEN 1 AND 640
                AND fil_thumbnail_height BETWEEN 1 AND 640)
        )
    );

-- migrate:down
LOCK TABLE public.files IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.files WHERE fil_thumbnail_storage_locator IS NOT NULL) THEN
        RAISE EXCEPTION 'Cannot roll back image variants while optimized images are registered';
    END IF;
END;
$$;
ALTER TABLE public.files
    DROP CONSTRAINT fil_image_variants_ck,
    DROP CONSTRAINT fil_thumbnail_storage_locator_uq,
    DROP COLUMN fil_thumbnail_storage_locator,
    DROP COLUMN fil_thumbnail_size_bytes,
    DROP COLUMN fil_thumbnail_width,
    DROP COLUMN fil_thumbnail_height;
