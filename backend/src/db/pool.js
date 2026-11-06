import pg from "pg";
import { logger } from "../logging/logger.js";

const { Pool } = pg;

export const pool = new Pool();

pool.on("error", (error) => {
  logger.error({ event: "database.pool.error", err: error });
});
