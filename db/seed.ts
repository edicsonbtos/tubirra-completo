import { getDb } from "../api/queries/connection";
import { businesses, users, products, exchangeRates } from "./schema";
import bcrypt from "bcryptjs";

function seed() {
  const db = getDb();
  const SALT_ROUNDS = 10;

  console.log("Seeding database...");

  // Hash passwords
  const adminPassword = bcrypt.hashSync("admin123", SALT_ROUNDS);
  const cashierPassword = bcrypt.hashSync("cajera123", SALT_ROUNDS);
  const bartenderPassword = bcrypt.hashSync("barra123", SALT_ROUNDS);

  // 1. Create business
  console.log("Creating business...");
  db.insert(businesses).values({
    name: "Licoreria El Puente",
    address: "Av. Principal, Local 42, Caracas, Venezuela",
    isActive: 1,
  }).run();

  // 2. Create users (business_id = 1)
  console.log("Creating users...");
  db.insert(users).values([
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
  ]).run();

  // 3. Create product (Cerveza Polar at $0.80 USD)
  console.log("Creating product...");
  db.insert(products).values({
    businessId: 1,
    name: "Cerveza Polar",
    unitPriceUsd: 0.8,
    unitPriceBs: 900.0,
    isActive: 1,
  }).run();

  // 4. Create initial exchange rate
  console.log("Creating exchange rate...");
  db.insert(exchangeRates).values({
    rateUsdToBs: 40.0,
    source: "MANUAL",
    fetchedAt: new Date(),
  }).run();

  console.log("Seed completed successfully!");
  console.log("");
  console.log("Login credentials:");
  console.log("  Admin:    admin@tubirra.ve / admin123");
  console.log("  Cajera:   cajera@tubirra.ve / cajera123");
  console.log("  Bartender: barra@tubirra.ve / barra123");
}

seed();
