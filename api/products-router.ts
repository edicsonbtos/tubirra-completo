import { z } from "zod";
import { createRouter, authedQuery, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { products } from "@db/schema";
import { eq } from "drizzle-orm";

export const productsRouter = createRouter({
  list: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    return db
      .select()
      .from(products)
      .where(eq(products.businessId, ctx.user.businessId));
  }),

  getById: authedQuery
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();
      const result = await db
        .select()
        .from(products)
        .where(eq(products.id, input.id))
        .limit(1);
      return result[0] || null;
    }),

  update: adminQuery
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        unitPriceUsd: z.coerce.number().positive().optional(),
        unitPriceBs: z.coerce.number().positive().optional(),
        isActive: z.number().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...data } = input;
      await db
        .update(products)
        .set(data)
        .where(eq(products.id, id));
      return { success: true };
    }),

  setBeerPrice: adminQuery
    .input(z.object({ unitPriceBs: z.coerce.number().positive().max(1_000_000) }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const current = await db
        .select()
        .from(products)
        .where(eq(products.businessId, ctx.user.businessId))
        .limit(1);
      if (!current[0]) throw new Error("No hay producto configurado");
      await db
        .update(products)
        .set({ unitPriceBs: input.unitPriceBs })
        .where(eq(products.id, current[0].id));
      return { success: true, unitPriceBs: input.unitPriceBs };
    }),
});
