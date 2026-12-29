import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { beerSessions, transactions, products, exchangeRates } from "@db/schema";
import { eq, and, gte, sql } from "drizzle-orm";

export const dashboardRouter = createRouter({
  cashier: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sessions = await db
      .select()
      .from(beerSessions)
      .where(
        and(
          eq(beerSessions.businessId, ctx.user.businessId),
          eq(beerSessions.cashierId, ctx.user.id),
          gte(beerSessions.createdAt, today)
        )
      );

    const birrasVendidas = sessions.reduce(
      (acc, s) => acc + s.totalBirras,
      0
    );
    const birrasDespachadas = sessions.reduce(
      (acc, s) => acc + (s.totalBirras - s.remainingBirras),
      0
    );
    const ventasUsd = sessions.reduce(
      (acc, s) => acc + (s.totalPaidUsd || 0),
      0
    );
    const ventasBs = sessions.reduce(
      (acc, s) => acc + (s.totalPaidBs || 0),
      0
    );

    // Get product info
    const productList = await db
      .select()
      .from(products)
      .where(eq(products.businessId, ctx.user.businessId))
      .limit(1);

    // Get exchange rate
    const rate = await db
      .select()
      .from(exchangeRates)
      .orderBy(sql`${exchangeRates.fetchedAt} DESC`)
      .limit(1);

      return {
        birrasVendidas,
        birrasDespachadas,
      ventasUsd: ventasUsd.toFixed(2),
      ventasBs: ventasBs.toFixed(2),
      unitPrice: productList[0]?.unitPriceUsd || 0.8,
      exchangeRate: rate[0]?.rateUsdToBs || 40,
    };
  }),

  admin: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // All sessions for this business
    const allSessions = await db
      .select()
      .from(beerSessions)
      .where(eq(beerSessions.businessId, ctx.user.businessId));

    // Total metrics
    const totalBirrasVendidas = allSessions.reduce(
      (acc, s) => acc + s.totalBirras,
      0
    );
    const totalBirrasDespachadas = allSessions.reduce(
      (acc, s) => acc + (s.totalBirras - s.remainingBirras),
      0
    );
    const totalIngresosUsd = allSessions.reduce(
      (acc, s) => acc + (s.totalPaidUsd || 0),
      0
    );
    const totalIngresosBs = allSessions.reduce(
      (acc, s) => acc + (s.totalPaidBs || 0),
      0
    );
    const pulserasActivas = allSessions.filter(
      (s) => s.status === "active"
    ).length;

    // Sessions today
    const todaySessions = allSessions.filter(
      (s) => new Date(s.createdAt) >= today
    );
    const birrasHoy = todaySessions.reduce(
      (acc, s) => acc + s.totalBirras,
      0
    );

    // Exchange rate
    const rate = await db
      .select()
      .from(exchangeRates)
      .orderBy(sql`${exchangeRates.fetchedAt} DESC`)
      .limit(1);

    // Payment method breakdown
    const cashUsd = allSessions.filter(
      (s) => s.paymentMethod === "cash_usd"
    ).length;
    const cashBs = allSessions.filter(
      (s) => s.paymentMethod === "cash_bs"
    ).length;
    const pos = allSessions.filter(
      (s) => s.paymentMethod === "point_of_sale"
    ).length;
    const totalPayments = cashUsd + cashBs + pos || 1;

    // Recent transactions for the whole business (not just the viewer's own).
    const recentTx = await db
      .select({
        id: transactions.id,
        sessionId: transactions.sessionId,
        type: transactions.type,
        quantity: transactions.quantity,
        revenueUsd: transactions.revenueUsd,
        revenueBs: transactions.revenueBs,
        deviceType: transactions.deviceType,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .leftJoin(beerSessions, eq(transactions.sessionId, beerSessions.id))
      .where(eq(beerSessions.businessId, ctx.user.businessId))
      .orderBy(sql`${transactions.createdAt} DESC`)
      .limit(10);

    return {
      totalBirrasVendidas,
      totalBirrasDespachadas,
      totalIngresosUsd: totalIngresosUsd.toFixed(2),
      totalIngresosBs: totalIngresosBs.toFixed(2),
      pulserasActivas,
      birrasHoy,
      exchangeRate: rate[0]?.rateUsdToBs || "40.00",
      paymentMethods: {
        cashUsd: Math.round((cashUsd / totalPayments) * 100),
        cashBs: Math.round((cashBs / totalPayments) * 100),
        pos: Math.round((pos / totalPayments) * 100),
      },
      recentTransactions: recentTx,
    };
  }),

  daily: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const txData = await db
      .select({
        type: transactions.type,
        quantity: transactions.quantity,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .innerJoin(beerSessions, eq(transactions.sessionId, beerSessions.id))
      .where(
        and(
          eq(beerSessions.businessId, ctx.user.businessId),
          gte(transactions.createdAt, sevenDaysAgo)
        )
      )
      .orderBy(sql`${transactions.createdAt} ASC`);

    const days: Record<string, { date: string; ventas: number; despachos: number }> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split("T")[0];
      days[key] = { date: key, ventas: 0, despachos: 0 };
    }

    for (const tx of txData) {
      const key = new Date(tx.createdAt).toISOString().split("T")[0];
      if (!days[key]) continue;
      if (tx.type === "purchase") days[key].ventas += tx.quantity;
      if (tx.type === "dispatch") days[key].despachos += tx.quantity;
    }

    return Object.values(days);
  }),
});
