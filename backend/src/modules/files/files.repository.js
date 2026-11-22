export async function insertFile(client, file, locator, thumbnailLocator) {
  const { rows } = await client.query(`INSERT INTO public.files
    (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height,
     fil_thumbnail_storage_locator,fil_thumbnail_size_bytes,fil_thumbnail_width,fil_thumbnail_height)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING fil_id`,
  [file.kind, locator, file.originalName, file.mimeType, file.sizeBytes, file.width, file.height,
    thumbnailLocator, file.thumbnail?.sizeBytes ?? null, file.thumbnail?.width ?? null, file.thumbnail?.height ?? null]);
  return rows[0].fil_id;
}
