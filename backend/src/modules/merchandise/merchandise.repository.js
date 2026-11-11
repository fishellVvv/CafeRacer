import { pool } from "../../db/pool.js";

const summaryFields = "p.mpr_id, p.mpr_name, p.mpr_category, p.mpr_price_eur";

export async function listPublishedMerchandise({ search = null, category = null }) {
  const { rows } = await pool.query(`
    SELECT ${summaryFields},
      i.mpi_fil_id, f.fil_file_kind
    FROM public.merchandise_products AS p
    LEFT JOIN public.merchandise_product_images AS i ON i.mpi_mpr_id = p.mpr_id AND i.mpi_is_primary = true
    LEFT JOIN public.files AS f ON f.fil_id = i.mpi_fil_id
    WHERE p.mpr_publication_status = 'published'
      AND ($1::text IS NULL OR strpos(lower(p.mpr_name), lower($1::text)) > 0)
      AND ($2::text IS NULL OR p.mpr_category = $2)
    ORDER BY p.mpr_id ASC
  `, [search, category]);
  return rows;
}

export async function findPublishedMerchandise(id) {
  const { rows } = await pool.query(`
    SELECT ${summaryFields}, p.mpr_description, p.mpr_sizes_description,
      p.mpr_colours_description, p.mpr_features_description,
      i.mpi_fil_id, i.mpi_is_primary, i.mpi_sort_order, f.fil_file_kind
    FROM public.merchandise_products AS p
    LEFT JOIN public.merchandise_product_images AS i ON i.mpi_mpr_id = p.mpr_id
    LEFT JOIN public.files AS f ON f.fil_id = i.mpi_fil_id
    WHERE p.mpr_id = $1 AND p.mpr_publication_status = 'published'
    ORDER BY i.mpi_sort_order ASC
  `, [id]);
  return rows;
}
