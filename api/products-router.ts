import { z } from "zod";
import { createRouter, authedQuery, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { products } from "@db/schema";
import { eq, and } from "drizzle-orm";

export const productsRouter = createRouter({
  list: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    // Admins see every product (incl. inactive, so they can reactivate);
    // cashier/bartender only see active products.
    const rows = await db
      .select()
      .from(products)
      .where(eq(products.businessId, ctx.user.businessId));
    return ctx.user.role === "super_admin" ? rows : rows.filter((p) => p.isActive === 1);
  }),

  // Admin-only: create a product inside the admin's own business.
  create: adminQuery
    .input(
      z.object({
        name: z.string().min(1),
        unitPriceUsd: z.coerce.number().positive(),
        unitPriceBs: z.coerce.number().nonnegative(),
        isActive: z.union([z.literal(0), z.literal(1)]).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const result = db
        .insert(products)
        .values({
          name: input.name,
          businessId: ctx.user.businessId,
          unitPriceUsd: input.unitPriceUsd,
          unitPriceBs: input.unitPriceBs,
          isActive: input.isActive ?? 1,
        })
        .returning({ id: products.id })
        .all();
      return { success: true, id: result[0].id };
    }),

  getById: authedQuery
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = getDb();
      const result = await db
        .select()
        .from(products)
        .where(
          and(
            eq(products.id, input.id),
            eq(products.businessId, ctx.user.businessId)
          )
        )
        .limit(1);
      return result[0] || null;
    }),

  update: adminQuery
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1).optional(),
        unitPriceUsd: z.coerce.number().positive().optional(),
        unitPriceBs: z.coerce.number().nonnegative().optional(),
        isActive: z.union([z.literal(0), z.literal(1)]).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const { id, ...data } = input;
      const result = await db
        .update(products)
        .set(data)
        .where(
          and(
            eq(products.id, id),
            eq(products.businessId, ctx.user.businessId)
          )
        );
      if (result.changes === 0) {
        throw new Error("Producto no encontrado en tu licoreria");
      }
      return { success: true };
    }),
});
