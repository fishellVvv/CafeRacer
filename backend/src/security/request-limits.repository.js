import { pool } from "../db/pool.js";

export function requestLimitRepository(database = pool) {
  return {
    async transaction(operation) {
      const client = await database.connect();
      try {
        await client.query("BEGIN");
        const result = await operation({ client,
          async lock(definitions, ip, identity) {
            const { rows: [keys] } = await client.query(`SELECT
              sha256(convert_to(regexp_replace(host($1::inet),'^::ffff:',''),'UTF8')) AS ip,
              CASE WHEN $2::text IS NULL THEN NULL ELSE sha256(convert_to(lower(btrim($2::text)),'UTF8')) END AS identity`, [ip, identity]);
            const buckets = definitions.filter(definition => definition.subject === "ip" || keys.identity).map(definition => ({
              ...definition, key: definition.subject === "ip" ? keys.ip : keys.identity,
            })).sort((a, b) => a.counter < b.counter ? -1 : a.counter > b.counter ? 1 : 0);
            for (const bucket of buckets) {
              await client.query("INSERT INTO public.request_rate_limits (counter,subject) VALUES ($1,$2) ON CONFLICT DO NOTHING", [bucket.counter, bucket.key]);
              const { rows: [row] } = await client.query("SELECT events FROM public.request_rate_limits WHERE counter=$1 AND subject=$2 FOR UPDATE", [bucket.counter, bucket.key]);
              bucket.events = row.events;
            }
            // Sample the shared database clock only after all lock waits.
            const { rows: [clock] } = await client.query("SELECT clock_timestamp() AS now");
            return { buckets, now: clock.now };
          },
          async save(bucket, events) {
            await client.query("UPDATE public.request_rate_limits SET events=$3::timestamptz[] WHERE counter=$1 AND subject=$2", [bucket.counter, bucket.key, events]);
          },
          async savepoint() { await client.query("SAVEPOINT account_attempt"); },
          async rollbackAttempt() { await client.query("ROLLBACK TO SAVEPOINT account_attempt"); },
        });
        await client.query("COMMIT");
        return result;
      } catch (error) { await client.query("ROLLBACK"); throw error; }
      finally { client.release(); }
    },
  };
}
