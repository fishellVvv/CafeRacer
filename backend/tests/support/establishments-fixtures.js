// Fictional test values, separate from the approved demonstration catalogue.
// Explicit BIGINT identities exercise precision without advancing sequences to exhaustion.
export async function insertFixtures(client, marker) {
  const venues = {};
  const services = {};
  const types = {};
  const ids = { establishments: [], credit_accounts: [], service_types: [], establishment_services: [] };
  async function venue(key, suffix, explicitId, optional = false, active = true) {
    const values = [marker + suffix, `Dirección ficticia de integración ${key}`, active,
      active ? "40.416775" : null, active ? "-3.703790" : null,
      optional ? "Descripción ficticia de integración" : null,
      optional ? "Lunes a sábado, 09:00–20:00" : null,
      optional ? "+34910000000" : null, optional ? "integration@example.invalid" : null,
      optional ? "Aviso ficticio de integración" : null];
    if (key === "tieA") values[6] = "Domingos, 10:00–14:00";
    if (key === "nulls") { values[3] = "-90.000000"; values[4] = "180.000000"; }
    if (key === "empty") { values[3] = "90.000000"; values[4] = "-180.000000"; }
    const { rows: [row] } = await client.query(`INSERT INTO public.establishments
      (${explicitId ? "est_id," : ""}est_trade_name,est_address,est_active,est_latitude,est_longitude,
       est_description,est_opening_hours,est_contact_phone,est_contact_email,est_operational_notices)
      ${explicitId ? "OVERRIDING SYSTEM VALUE" : ""}
      VALUES (${values.map((_, i) => `$${i + 1}`).join(",")}${explicitId ? ",$11" : ""}) RETURNING *`,
    explicitId ? [explicitId, ...values] : values);
    ids.establishments.push(row.est_id); venues[key] = row;
    const { rows: [account] } = await client.query(`INSERT INTO public.credit_accounts(cac_est_id)
      VALUES ($1) RETURNING cac_id`, [row.est_id]); ids.credit_accounts.push(account.cac_id);
  }
  await venue("full", " Alfa", "9007199254740993", true);
  await venue("tieA", " alfa");
  await venue("tieB", " Alfa");
  await venue("nulls", " Beta", "9223372036854775807");
  await venue("empty", " Gamma");
  await venue("inactive", " Retirado", undefined, false, false);
  for (const [key, name, id] of [["coffee", marker.toLowerCase() + " Cafetería", undefined],
    ["books", marker.toUpperCase() + " LIBRERÍA", "9007199254740995"]]) {
    const { rows: [row] } = await client.query(`INSERT INTO public.service_types
      (${id ? "stp_id," : ""}stp_name) ${id ? "OVERRIDING SYSTEM VALUE" : ""}
      VALUES (${id ? "$1,$2" : "$1"}) RETURNING *`, id ? [id, name] : [name]);
    types[key] = row; ids.service_types.push(row.stp_id);
  }
  for (const [key, venueKey, typeKey, name, description, available, id] of [
    ["barHigh", "full", "coffee", "Barra", "Barra principal", true, "9007199254740997"],
    ["barLow", "full", "coffee", "Barra", "Barra indisponible", false],
    ["terrace", "full", "coffee", "Terraza", "Servicio exterior", true],
    ["unnamed", "full", "coffee", null, null, false],
    ["books", "full", "books", "Lecturas", "Libros de prueba", true],
    ["nulls", "nulls", "coffee", null, null, false],
  ]) {
    const values = [venues[venueKey].est_id, types[typeKey].stp_id, name, description, available];
    const { rows: [row] } = await client.query(`INSERT INTO public.establishment_services
      (${id ? "esv_id," : ""}esv_est_id,esv_stp_id,esv_name,esv_description,esv_available)
      ${id ? "OVERRIDING SYSTEM VALUE" : ""} VALUES (${id ? "$1,$2,$3,$4,$5,$6" : "$1,$2,$3,$4,$5"}) RETURNING *`,
    id ? [id, ...values] : values);
    services[key] = row; ids.establishment_services.push(row.esv_id);
  }
  return { venues, services, types, ids, marker };
}
