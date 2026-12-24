import { z } from "zod";
import { createRouter, publicQuery, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { exchangeRates } from "@db/schema";
import { desc } from "drizzle-orm";
import { syncBcvRate } from "./lib/bcv";

export const exchangeRouter = createRouter({
  get: publicQuery.query(async () => {
    const db = getDb();
    const rate = await db
      .select()
      .from(exchangeRates)
      .orderBy(desc(exchangeRates.fetchedAt), desc(exchangeRates.id))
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

  update: adminQuery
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

  sync: adminQuery.mutation(async () => {
    const fetched = await syncBcvRate();
    if (!fetched) {
      throw new Error("No se pudo actualizar la tasa BCV; se conserva la ultima tasa buena");
    }
    return { success: true, rate: fetched.rate, source: fetched.source, detail: fetched.detail };
  }),
});
