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

export const merchandiseFields = { name: "mpr_name", description: "mpr_description", category: "mpr_category", priceEur: "mpr_price_eur",
  sizesDescription: "mpr_sizes_description", coloursDescription: "mpr_colours_description", featuresDescription: "mpr_features_description" };

export async function findAdminMerchandise(client = pool, { id = null, publicationStatus = null } = {}) {
  const { rows } = await client.query(`SELECT p.*, i.mpi_fil_id, i.mpi_is_primary, i.mpi_sort_order, f.fil_file_kind
    FROM public.merchandise_products p
    LEFT JOIN public.merchandise_product_images i ON i.mpi_mpr_id = p.mpr_id
    LEFT JOIN public.files f ON f.fil_id = i.mpi_fil_id
    WHERE ($1::bigint IS NULL OR p.mpr_id = $1) AND ($2::text IS NULL OR p.mpr_publication_status = $2)
    ORDER BY p.mpr_id, i.mpi_sort_order`, [id, publicationStatus]);
  return rows;
}

export async function lockProduct(client, id) {
  const { rows } = await client.query("SELECT * FROM public.merchandise_products WHERE mpr_id=$1 FOR UPDATE", [id]);
  return rows[0] ?? null;
}

export async function insertProduct(client, data) {
  const keys = Object.keys(data);
  if (!keys.length) return (await client.query("INSERT INTO public.merchandise_products DEFAULT VALUES RETURNING mpr_id")).rows[0].mpr_id;
  const columns = keys.map(key => merchandiseFields[key]);
  return (await client.query(`INSERT INTO public.merchandise_products (${columns.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING mpr_id`, keys.map(key => data[key]))).rows[0].mpr_id;
}

export async function updateProduct(client, id, data) {
  const keys = Object.keys(data);
  if (!keys.length) return;
  await client.query(`UPDATE public.merchandise_products SET ${keys.map((key, i) => `${merchandiseFields[key]}=$${i + 2}`).join(",")} WHERE mpr_id=$1`, [id, ...keys.map(key => data[key])]);
}

export async function lockProductImages(client, id) {
  const { rows } = await client.query(`SELECT i.mpi_is_primary, f.fil_file_kind, f.fil_mime_type, f.fil_size_bytes
    FROM public.merchandise_product_images i JOIN public.files f ON f.fil_id=i.mpi_fil_id
    WHERE i.mpi_mpr_id=$1 ORDER BY i.mpi_sort_order FOR SHARE OF i`, [id]);
  return rows;
}

export async function updateProductStatus(client, id, status) {
  await client.query("UPDATE public.merchandise_products SET mpr_publication_status=$2 WHERE mpr_id=$1", [id, status]);
}
