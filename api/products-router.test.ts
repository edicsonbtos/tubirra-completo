import { describe, it, expect } from "vitest";
import { setupDb, makeCaller } from "./test/helpers";
import { getDb } from "./queries/connection";
import { products } from "@db/schema";
import { eq } from "drizzle-orm";

describe("products-router", () => {
  it("list only returns the user's business products", async () => {
    const { admin, business2 } = setupDb();

    const mine = await makeCaller(admin as any).products.list.query();
    expect(mine.every((p: { businessId: number }) => p.businessId === admin.businessId)).toBe(true);

    const theirs = await makeCaller(business2 as any).products.list.query();
    expect(theirs.every((p: { businessId: number }) => p.businessId === business2.businessId)).toBe(true);
    expect(theirs.length).toBe(1);
  });

  it("getById is scoped by business (no cross-tenant read)", async () => {
    const { admin, business2 } = setupDb();

    const db = getDb();
    const business2Product = db
      .select()
      .from(products)
      .where(eq(products.businessId, business2.businessId))
      .limit(1)
      .all();
    const foreignId = business2Product[0].id;

    const adminCaller = makeCaller(admin as any);
    const foreign = await adminCaller.products.getById.query({ id: foreignId });
    expect(foreign).toBeNull();
  });

  it("update is admin-only", async () => {
    const { admin, cashier } = setupDb();
    const db = getDb();
    const product = db
      .select()
      .from(products)
      .where(eq(products.businessId, admin.businessId))
      .limit(1)
      .all();
    const id = product[0].id;

    const adminCaller = makeCaller(admin as any);
    const ok = await adminCaller.products.update.mutate({
      id,
      unitPriceUsd: 1.5,
    });
    expect(ok.success).toBe(true);

    const cashierCaller = makeCaller(cashier as any);
    await expect(
      cashierCaller.products.update.mutate({ id, unitPriceUsd: 2 })
    ).rejects.toThrow(/insufficient permissions|forbidden/i);
  });

  it("update rejects a non-positive price", async () => {
    const { admin } = setupDb();
    const db = getDb();
    const product = db
      .select()
      .from(products)
      .where(eq(products.businessId, admin.businessId))
      .limit(1)
      .all();
    const id = product[0].id;

    const caller = makeCaller(admin as any);
    await expect(
      caller.products.update.mutate({ id, unitPriceUsd: -5 })
    ).rejects.toThrow();
  });

  it("update cannot touch another business's product", async () => {
    const { admin, business2 } = setupDb();
    const db = getDb();
    const foreign = db
      .select()
      .from(products)
      .where(eq(products.businessId, business2.businessId))
      .limit(1)
      .all();
    const foreignId = foreign[0].id;

    const caller = makeCaller(admin as any);
    await expect(
      caller.products.update.mutate({ id: foreignId, unitPriceUsd: 9 })
    ).rejects.toThrow(/no encontrado/i);
  });

  it("create is admin-only and scoped to the admin's business", async () => {
    const { admin, cashier } = setupDb();

    // Cashier cannot create.
    const cashierCaller = makeCaller(cashier as any);
    await expect(
      cashierCaller.products.create.mutate({
        name: "Cerveza Nueva",
        unitPriceUsd: 1,
        unitPriceBs: 40,
      })
    ).rejects.toThrow(/insufficient permissions|forbidden/i);

    // Admin can create inside their own business.
    const res = await makeCaller(admin as any).products.create.mutate({
      name: "Cerveza Nueva",
      unitPriceUsd: 1.2,
      unitPriceBs: 48,
    });
    expect(res.success).toBe(true);

    const db = getDb();
    const created = db
      .select()
      .from(products)
      .where(eq(products.id, res.id))
      .limit(1)
      .all();
    expect(created[0].businessId).toBe(admin.businessId);
    expect(created[0].unitPriceUsd).toBe(1.2);
  });
});
