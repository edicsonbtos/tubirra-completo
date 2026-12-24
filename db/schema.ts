import {
  sqliteTable,
  text,
  integer,
  real,
  index,
} from "drizzle-orm/sqlite-core";

// ─── 1. BUSINESSES (Licorerías) ──────────────────────────────────────
export const businesses = sqliteTable("businesses", {
  id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  address: text("address"),
  isActive: integer("is_active")
    .notNull()
    .default(1),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
});

export type Business = typeof businesses.$inferSelect;
export type InsertBusiness = typeof businesses.$inferInsert;

// ─── 2. USERS (Operadores) ───────────────────────────────────────────
export const users = sqliteTable("users", {
  id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
  businessId: integer("business_id", { mode: "number" }).notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["super_admin", "cashier", "bartender"] })
    .notNull()
    .default("cashier"),
  name: text("name").notNull(),
  isActive: integer("is_active")
    .notNull()
    .default(1),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
  lastSignInAt: integer("last_sign_in_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── 3. PRODUCTS (Configuración de birra) ────────────────────────────
export const products = sqliteTable("products", {
  id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
  businessId: integer("business_id", { mode: "number" }).notNull(),
  name: text("name").notNull(),
  unitPriceUsd: real("unit_price_usd").notNull(),
  unitPriceBs: real("unit_price_bs").notNull(),
  isActive: integer("is_active")
    .notNull()
    .default(1),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
});

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;

// ─── 4. EXCHANGE RATES (Cache BCV) ───────────────────────────────────
export const exchangeRates = sqliteTable("exchange_rates", {
  id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
  rateUsdToBs: real("rate_usd_to_bs").notNull(),
  source: text("source").notNull().default("BCV"),
  fetchedAt: integer("fetched_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
});

export type ExchangeRate = typeof exchangeRates.$inferSelect;
export type InsertExchangeRate = typeof exchangeRates.$inferInsert;

// ─── 5. BEER SESSIONS (Pulseras / Carteras de birras) ────────────────
export const beerSessions = sqliteTable(
  "beer_sessions",
  {
    id: text("id").primaryKey(), // formato: BIR-2847 (nanoid)
    businessId: integer("business_id", { mode: "number" }).notNull(),
    cashierId: integer("cashier_id", { mode: "number" }).notNull(),
    customerName: text("customer_name"),
    totalBirras: integer("total_birras").notNull().default(0),
    remainingBirras: integer("remaining_birras").notNull().default(0),
    paymentMethod: text("payment_method", { enum: ["cash_bs", "cash_usd", "point_of_sale"] }).notNull(),
    totalPaidUsd: real("total_paid_usd").notNull().default(0),
    totalPaidBs: real("total_paid_bs").notNull().default(0),
    status: text("status", { enum: ["active", "closed", "cancelled"] })
      .notNull()
      .default("active"),
    createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
    closedAt: integer("closed_at", { mode: "timestamp" }),
  },
  (table) => [
    index("idx_sessions_business").on(table.businessId),
    index("idx_sessions_status").on(table.status),
    index("idx_sessions_created").on(table.createdAt),
  ]
);

export type BeerSession = typeof beerSessions.$inferSelect;
export type InsertBeerSession = typeof beerSessions.$inferInsert;

// ─── 6. TRANSACTIONS (Movimientos) ──────────────────────────────────
export const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    sessionId: text("session_id").notNull(),
    type: text("type", { enum: ["purchase", "dispatch", "reload"] }).notNull(),
    quantity: integer("quantity").notNull(),
    operatorId: integer("operator_id", { mode: "number" }).notNull(),
    deviceType: text("device_type", { enum: ["cashier", "bar"] }).notNull(),
    unitPriceUsd: real("unit_price_usd").notNull().default(0),
    unitPriceBs: real("unit_price_bs").notNull().default(0),
    amountUsd: real("amount_usd").notNull().default(0),
    amountBs: real("amount_bs").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
  },
  (table) => [
    index("idx_transactions_session").on(table.sessionId),
    index("idx_transactions_type").on(table.type),
    index("idx_transactions_created").on(table.createdAt),
  ]
);

export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = typeof transactions.$inferInsert;
