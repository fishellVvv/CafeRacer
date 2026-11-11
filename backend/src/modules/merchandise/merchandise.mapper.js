export function toMerchandiseSummary(row) {
  // The schema enforces at most one primary; existence and image type are cross-table invariants.
  if (row.mpi_fil_id === null || row.fil_file_kind !== "image") {
    throw new TypeError("Published product has an invalid primary image");
  }
  return {
    id: String(row.mpr_id),
    name: row.mpr_name,
    category: row.mpr_category,
    priceEur: row.mpr_price_eur,
    primaryImageFileId: String(row.mpi_fil_id),
  };
}

export function toMerchandiseDetail(rows) {
  const primary = rows.filter(row => row.mpi_is_primary === true);
  if (primary.length !== 1 || rows.some(row => row.mpi_fil_id === null || row.fil_file_kind !== "image")) {
    throw new TypeError("Published product has an invalid image gallery");
  }
  const row = primary[0];
  return {
    ...toMerchandiseSummary(row),
    description: row.mpr_description,
    sizesDescription: row.mpr_sizes_description,
    coloursDescription: row.mpr_colours_description,
    featuresDescription: row.mpr_features_description,
    images: rows.map(image => ({
      fileId: String(image.mpi_fil_id),
      isPrimary: image.mpi_is_primary,
      sortOrder: image.mpi_sort_order,
    })),
  };
}

export function toAdminMerchandise(rows) {
  const row = rows[0], images = rows.filter(item => item.mpi_fil_id !== null);
  const primary = images.filter(item => item.mpi_is_primary);
  if (row.mpr_publication_status === "published" && (primary.length !== 1 || primary[0].fil_file_kind !== "image")) {
    throw new TypeError("Published product has an invalid primary image");
  }
  return { id: String(row.mpr_id), name: row.mpr_name, description: row.mpr_description, category: row.mpr_category, priceEur: row.mpr_price_eur,
    sizesDescription: row.mpr_sizes_description, coloursDescription: row.mpr_colours_description, featuresDescription: row.mpr_features_description,
    publicationStatus: row.mpr_publication_status, primaryImageFileId: primary.length ? String(primary[0].mpi_fil_id) : null,
    images: images.map(image => ({ fileId: String(image.mpi_fil_id), isPrimary: image.mpi_is_primary, sortOrder: image.mpi_sort_order })) };
}
