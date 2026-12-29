import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { env } from "../lib/env";
import * as schema from "@db/schema";
import * as relations from "@db/relations";

const fullSchema = { ...schema, ...relations };

let client: Database.Database | null = null;
let instance: ReturnType<typeof drizzle<typeof fullSchema>> | null = null;

export function getDb() {
  if (!instance) {
    const dbPath = env.databaseUrl.replace(/^file:/, "");
    client = new Database(dbPath);
    // Concurrency: WAL avoids writer/reader locks; busy_timeout waits instead
    // of throwing SQLITE_BUSY when caja and barra act at the same time.
    client.pragma("journal_mode = WAL");
    client.pragma("busy_timeout = 5000");
    client.pragma("foreign_keys = ON");
    instance = drizzle(client, {
      schema: fullSchema,
    });
  }
  return instance;
}

/**
 * Drops the current connection. Tests use this to point at an in-memory DB
 * (DATABASE_URL=file::memory:) and rebuild between cases.
 */
export function resetDb() {
  if (instance) {
    instance.$client?.close();
    instance = null;
    client = null;
  }
}
