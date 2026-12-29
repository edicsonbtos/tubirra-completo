import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { getDb, resetDb } from "../queries/connection";
import { appRouter } from "../router";
import {
  businesses,
  users,
  products,
  exchangeRates,
  beerSessions,
} from "@db/schema";
import { eq } from "drizzle-orm";
import type { TrpcContext } from "../context";
import type { User } from "@db/schema";

const MIGRATION_SQL = fs.readFileSync(
  path.resolve(import.meta.dirname, "../../db/migrations/0000_init.sql"),
  "utf8"
);

export const callerFactory = appRouter.createCaller;

export type TestUser = {
  id: number;
  name: string;
  email: string;
  role: "super_admin" | "cashier" | "bartender";
  businessId: number;
  isActive: boolean;
};

/** Applies the init migration to the in-memory DB and seeds fixtures. */
export function setupDb(): {
  admin: TestUser;
  cashier: TestUser;
  bartender: TestUser;
  business2: TestUser;
} {
  resetDb();
  const db = getDb();
  // Execute the raw SQL migration against the underlying sqlite client.
  db.$client.exec(MIGRATION_SQL);

  // Two businesses to test cross-tenant isolation.
  db.insert(businesses)
    .values([
      { name: "Licoreria El Puente", address: "Av Principal", isActive: 1 },
      { name: "Licoreria Otra", address: "Otra Ubicacion", isActive: 1 },
    ])
    .run();

  const adminPassword = bcrypt.hashSync("admin123", 10);
  const cashierPassword = bcrypt.hashSync("cajera123", 10);
  const bartenderPassword = bcrypt.hashSync("barra123", 10);

  const insertedUsers = db
    .insert(users)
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
      {
        businessId: 1,
        email: "inactive@tubirra.ve",
        passwordHash: cashierPassword,
        role: "cashier",
        name: "Inactivo",
        isActive: 0,
      },
      {
        businessId: 2,
        email: "admin2@tubirra.ve",
        passwordHash: adminPassword,
        role: "super_admin",
        name: "Admin Otra",
        isActive: 1,
      },
    ])
    .returning({ id: users.id })
    .all();

  db.insert(products)
    .values([
      {
        businessId: 1,
        name: "Cerveza Polar",
        unitPriceUsd: 0.8,
        unitPriceBs: 32.0,
        isActive: 1,
      },
      {
        businessId: 2,
        name: "Cerveza Otra",
        unitPriceUsd: 1.0,
        unitPriceBs: 40.0,
        isActive: 1,
      },
    ])
    .run();

  db.insert(exchangeRates)
    .values({ rateUsdToBs: 40.0, source: "MANUAL", fetchedAt: new Date() })
    .run();

  const byId = (id: number) => {
    const row = db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1)
      .all();
    return row[0];
  };

  const admin = byId(insertedUsers[0].id) as unknown as TestUser;
  const cashier = byId(insertedUsers[1].id) as unknown as TestUser;
  const bartender = byId(insertedUsers[2].id) as unknown as TestUser;
  const business2 = byId(insertedUsers[4].id) as unknown as TestUser;

  return { admin, cashier, bartender, business2 };
}

/** Build a tRPC caller bound to a specific authenticated user. */
export function makeCaller(user?: User) {
  const ctx: TrpcContext = {
    req: new Request("http://localhost"),
    resHeaders: new Headers(),
    user,
  };
  const raw = callerFactory(ctx);
  // The server-side createCaller invokes procedures directly (no .mutate/.query
  // segment in the path). Wrap it so tests can use the familiar .mutate/.query
  // API without corrupting the resolved path.
  const wrap = (p: any): any =>
    new Proxy(p, {
      get(target, prop) {
        if (prop === "mutate" || prop === "query") {
          return (input?: unknown) => target(input);
        }
        const v = target[prop];
        if (v && (typeof v === "object" || typeof v === "function")) {
          return wrap(v);
        }
        return v;
      },
    });
  return wrap(raw);
}

/** Seed a session row directly (bypassing the router) for dispatch tests. */
export function seedSession(
  businessId: number,
  totalBirras: number
): string {
  const db = getDb();
  const sessionId = `BIR-TESTSEED${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  db.insert(beerSessions)
    .values({
      id: sessionId,
      businessId,
      cashierId: 1,
      customerName: "Test Customer",
      totalBirras,
      remainingBirras: totalBirras,
      paymentMethod: "cash_usd",
      totalPaidUsd: 0.8 * totalBirras,
      totalPaidBs: 32 * totalBirras,
      status: "active",
    })
    .run();
  return sessionId;
}
