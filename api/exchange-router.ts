import { z } from "zod";
import { createRouter, publicQuery, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { exchangeRates } from "@db/schema";
import { desc } from "drizzle-orm";

export const exchangeRouter = createRouter({
  get: publicQuery.query(async () => {
    const db = getDb();
    const rate = await db
      .select()
      .from(exchangeRates)
      .orderBy(desc(exchangeRates.fetchedAt))
      .limit(1);

    if (rate[0]) {
      return {
        rate: rate[0].rateUsdToBs,
        source: rate[0].source,
        fetchedAt: rate[0].fetchedAt,
      };
    }

    return { rate: "40.00", source: "DEFAULT", fetchedAt: new Date() };
  }),

  update: authedQuery
    .input(
      z.object({
        rate: z.coerce.number(),
        source: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      db.insert(exchangeRates).values({
        rateUsdToBs: input.rate,
        source: input.source || "MANUAL",
        fetchedAt: new Date(),
      }).run();
      return { success: true, rate: input.rate };
    }),

  sync: authedQuery.mutation(async () => {
    try {
      const res = await fetch(
        "https://pydolarve.org/api/v1/dollar?page=bcv"
      );
      if (!res.ok) throw new Error("BCV API error");
      const data = await res.json() as any;
      const rate = data.price?.toString?.() || data.rate?.toString?.() || data.usd?.price?.toString?.();
      if (!rate) throw new Error("Formato de respuesta inesperado");

      const db = getDb();
      db.insert(exchangeRates).values({
        rateUsdToBs: parseFloat(rate),
        source: "BCV",
        fetchedAt: new Date(),
      }).run();
      return { success: true, rate };
    } catch (e) {
      throw new Error(
        "Error sincronizando tasa BCV: " + (e as Error).message
      );
    }
  }),
});
