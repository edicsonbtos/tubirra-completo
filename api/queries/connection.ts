import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { env } from "../lib/env";
import { startBcvSync } from "../lib/bcv";
import { maybeResetDashboardOnce } from "../lib/dashboard-reset";
import * as schema from "@db/schema";
import * as relations from "@db/relations";

const fullSchema = { ...schema, ...relations };

let instance: ReturnType<typeof drizzle<typeof fullSchema>>;
let sqlite: Database.Database;

export function getSqlite() {
  getDb();
  return sqlite;
}

// Ruta de la base: DB_PATH (recomendado, p.ej. /data/tubirra.db) o DATABASE_URL=file:...
export function getDbPath() {
  const p = process.env.DB_PATH || env.databaseUrl.replace(/^file:/, "") || "./tubirra.db";
  return path.resolve(p);
}

export function getDb() {
  if (!instance) {
    const dbPath = getDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    sqlite = new Database(dbPath);
    sqlite.pragma("journal_mode = WAL");
    instance = drizzle(sqlite, { schema: fullSchema });
    initSchema(sqlite);
    maybeResetDashboardOnce(sqlite);
    startBcvSync();
  }
  return instance;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS businesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, address TEXT,
      is_active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL DEFAULT (unixepoch()));
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, business_id INTEGER NOT NULL, email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'cashier', name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch()), last_sign_in_at INTEGER NOT NULL DEFAULT (unixepoch()));
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT, business_id INTEGER NOT NULL, name TEXT NOT NULL,
      unit_price_usd REAL NOT NULL, unit_price_bs REAL NOT NULL, is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()));
    CREATE TABLE IF NOT EXISTS exchange_rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT, rate_usd_to_bs REAL NOT NULL, source TEXT NOT NULL DEFAULT 'BCV',
      fetched_at INTEGER NOT NULL DEFAULT (unixepoch()));
    CREATE TABLE IF NOT EXISTS beer_sessions (
      id TEXT PRIMARY KEY, business_id INTEGER NOT NULL, cashier_id INTEGER NOT NULL, customer_name TEXT,
      total_birras INTEGER NOT NULL DEFAULT 0, remaining_birras INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL, total_paid_usd REAL NOT NULL DEFAULT 0, total_paid_bs REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch()), closed_at INTEGER);
    CREATE INDEX IF NOT EXISTS idx_sessions_business ON beer_sessions(business_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_status ON beer_sessions(status);
    CREATE INDEX IF NOT EXISTS idx_sessions_created ON beer_sessions(created_at);
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL, type TEXT NOT NULL,
      quantity INTEGER NOT NULL, operator_id INTEGER NOT NULL, device_type TEXT NOT NULL,
      unit_price_usd REAL NOT NULL DEFAULT 0, unit_price_bs REAL NOT NULL DEFAULT 0,
      amount_usd REAL NOT NULL DEFAULT 0, amount_bs REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()));
    CREATE INDEX IF NOT EXISTS idx_transactions_session ON transactions(session_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
    CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(created_at);
  `);

  ensureTransactionAmountColumns(db);

  const n = (db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;
  if (n > 0) return;

  // Base vacia: crear negocio, producto y usuarios iniciales.
  // Contrasenas: variables ADMIN_PASSWORD / CASHIER_PASSWORD / BAR_PASSWORD; si faltan, se genera una aleatoria y se muestra en el log.
  const rnd = () => Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6).toUpperCase();
  const pw = {
    admin: process.env.ADMIN_PASSWORD || rnd(),
    cashier: process.env.CASHIER_PASSWORD || rnd(),
    bar: process.env.BAR_PASSWORD || rnd(),
  };
  const h = (p: string) => bcrypt.hashSync(p, 10);
  if (!(db.prepare("SELECT COUNT(*) AS n FROM businesses").get() as { n: number }).n) {
    db.prepare("INSERT INTO businesses (name, address) VALUES (?, ?)").run("Tu Birra", "Venezuela");
  }
  const ins = db.prepare("INSERT INTO users (business_id, email, password_hash, role, name) VALUES (1, ?, ?, ?, ?)");
  ins.run("admin@tubirra.ve", h(pw.admin), "super_admin", "Admin");
  ins.run("cajera@tubirra.ve", h(pw.cashier), "cashier", "Caja");
  ins.run("barra@tubirra.ve", h(pw.bar), "bartender", "Barra");
  if (!(db.prepare("SELECT COUNT(*) AS n FROM products").get() as { n: number }).n) {
    db.prepare("INSERT INTO products (business_id, name, unit_price_usd, unit_price_bs) VALUES (1, 'Cerveza', 0.8, 900.0)").run();
  }
  if (!(db.prepare("SELECT COUNT(*) AS n FROM exchange_rates").get() as { n: number }).n) {
    db.prepare("INSERT INTO exchange_rates (rate_usd_to_bs, source) VALUES (40.0, 'MANUAL')").run();
  }
  console.log("[init] Base vacia: usuarios iniciales creados.");
  if (!process.env.ADMIN_PASSWORD || !process.env.CASHIER_PASSWORD || !process.env.BAR_PASSWORD) {
    console.log("[init] Contrasenas generadas (define las variables para fijarlas):",
      `admin@tubirra.ve=${pw.admin} cajera@tubirra.ve=${pw.cashier} barra@tubirra.ve=${pw.bar}`);
  }
}

function columnNames(db: Database.Database, table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return new Set(rows.map((r) => r.name));
}

function ensureTransactionAmountColumns(db: Database.Database) {
  const cols = columnNames(db, "transactions");
  const add = (name: string) => {
    if (!cols.has(name)) db.exec(`ALTER TABLE transactions ADD COLUMN ${name} REAL NOT NULL DEFAULT 0`);
  };
  add("unit_price_usd");
  add("unit_price_bs");
  add("amount_usd");
  add("amount_bs");

  // Ventas viejas sin monto: congelar el precio que habia en productos al migrar.
  // Asi un cambio posterior de precio no recalcula esas ventas.
  const price = db.prepare("SELECT unit_price_usd AS usd, unit_price_bs AS bs FROM products LIMIT 1").get() as
    | { usd: number; bs: number }
    | undefined;
  if (!price) return;
  db.prepare(`
    UPDATE transactions
    SET unit_price_usd = ?, unit_price_bs = ?,
        amount_usd = quantity * ?, amount_bs = quantity * ?
    WHERE type IN ('purchase', 'reload')
      AND COALESCE(amount_bs, 0) = 0
      AND COALESCE(amount_usd, 0) = 0
  `).run(price.usd, price.bs, price.usd, price.bs);
}
