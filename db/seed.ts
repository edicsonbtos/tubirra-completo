import { getDb } from "../api/queries/connection";
import { businesses, users, products, exchangeRates } from "./schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";

function ensureSchema(db: ReturnType<typeof getDb>) {
  // Apply the init migration SQL if the tables do not exist yet, so seeding
  // works on a fresh database without a separate migrate step.
  const tableExists = db
    .$client
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='businesses'"
    )
    .get();
  if (!tableExists) {
    const sql = fs.readFileSync(
      path.resolve(import.meta.dirname, "./migrations/0000_init.sql"),
      "utf8"
    );
    db.$client.exec(sql);
  }
}

function seed() {
  const db = getDb();
  ensureSchema(db);
  const SALT_ROUNDS = 10;

  console.log("Seeding database...");

  // Hash passwords
  const adminPassword = bcrypt.hashSync("admin123", SALT_ROUNDS);
  const cashierPassword = bcrypt.hashSync("cajera123", SALT_ROUNDS);
  const bartenderPassword = bcrypt.hashSync("barra123", SALT_ROUNDS);

  // Idempotent: only create the business if it does not exist yet.
  const existingBusiness = db
    .select()
    .from(businesses)
    .where(eq(businesses.id, 1))
    .limit(1)
    .all();

  if (!existingBusiness[0]) {
    console.log("Creating business...");
    db.insert(businesses)
      .values({
        name: "Licoreria El Puente",
        address: "Av. Principal, Local 42, Caracas, Venezuela",
        isActive: 1,
      })
      .run();
  } else {
    console.log("Business already exists, skipping creation.");
  }

  // Users: only seed if the admin account is missing.
  const existingAdmin = db
    .select()
    .from(users)
    .where(eq(users.email, "admin@tubirra.ve"))
    .limit(1)
    .all();

  if (!existingAdmin[0]) {
    console.log("Creating users...");
    db.insert(users)
      .values([
        {
          businessId: 1,
          email: "admin@tubirra.ve",
          passwordHash: adminPassword,
          role: "super_admin",
          name: "Admin Principal",
          isActive: 1,
        },
        {
          businessId: 1,
          email: "cajera@tubirra.ve",
          passwordHash: cashierPassword,
          role: "cashier",
          name: "Maria Cajera",
          isActive: 1,
        },
        {
          businessId: 1,
          email: "barra@tubirra.ve",
          passwordHash: bartenderPassword,
          role: "bartender",
          name: "Pedro Bartender",
          isActive: 1,
        },
      ])
      .run();
  } else {
    console.log("Users already exist, skipping creation.");
  }

  // Product: seed only if none exists for the business.
  const existingProduct = db
    .select()
    .from(products)
    .where(eq(products.businessId, 1))
    .limit(1)
    .all();

  if (!existingProduct[0]) {
    console.log("Creating product...");
    db.insert(products)
      .values({
        businessId: 1,
        name: "Cerveza Polar",
        unitPriceUsd: 0.8,
        unitPriceBs: 32.0,
        isActive: 1,
      })
      .run();
  } else {
    console.log("Product already exists, skipping creation.");
  }

  // Exchange rate: seed only if none exists.
  const existingRate = db
    .select()
    .from(exchangeRates)
    .limit(1)
    .all();

  if (!existingRate[0]) {
    console.log("Creating exchange rate...");
    db.insert(exchangeRates)
      .values({
        rateUsdToBs: 40.0,
        source: "MANUAL",
        fetchedAt: new Date(),
      })
      .run();
  } else {
    console.log("Exchange rate already exists, skipping creation.");
  }

  console.log("Seed completed successfully!");
  console.log("");
  console.log("Login credentials:");
  console.log("  Admin:    admin@tubirra.ve / admin123");
  console.log("  Cajera:   cajera@tubirra.ve / cajera123");
  console.log("  Bartender: barra@tubirra.ve / barra123");
}

seed();
