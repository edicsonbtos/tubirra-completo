import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { transactions, beerSessions, users } from "@db/schema";
import { eq, desc } from "drizzle-orm";

export const transactionsRouter = createRouter({
  list: authedQuery
    .input(
      z.object({
        limit: z.number().min(1).max(100).optional().default(50),
        offset: z.number().min(0).optional().default(0),
      })
    )
    .query(async ({ input, ctx }) => {
      const db = getDb();
      return db
        .select()
        .from(transactions)
        .where(eq(transactions.operatorId, ctx.user.id))
        .orderBy(desc(transactions.createdAt))
        .limit(input.limit)
        .offset(input.offset);
    }),

  listByBusiness: authedQuery
    .input(
      z.object({
        limit: z.number().min(1).max(100).optional().default(50),
        offset: z.number().min(0).optional().default(0),
      })
    )
    .query(async ({ input, ctx }) => {
      const db = getDb();
      const result = await db
        .select({
          id: transactions.id,
          sessionId: transactions.sessionId,
          type: transactions.type,
          quantity: transactions.quantity,
          revenueUsd: transactions.revenueUsd,
          revenueBs: transactions.revenueBs,
          operatorName: users.name,
          deviceType: transactions.deviceType,
          createdAt: transactions.createdAt,
        })
        .from(transactions)
        .leftJoin(
          beerSessions,
          eq(transactions.sessionId, beerSessions.id)
        )
        .leftJoin(users, eq(transactions.operatorId, users.id))
        .where(eq(beerSessions.businessId, ctx.user.businessId))
        .orderBy(desc(transactions.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      return result;
    }),
});
