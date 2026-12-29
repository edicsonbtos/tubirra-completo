import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { beerSessions, transactions, products, exchangeRates } from "@db/schema";
import { eq, and, gte, sql } from "drizzle-orm";
import type Database from "better-sqlite3";

export const dashboardRouter = createRouter({
  cashier: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const client = db.$client as Database.Database;
    const today = Math.floor(startOfDay(new Date()) / 1000);

    // Aggregate in SQL: SUM/COUNT over the filtered rows instead of loading
    // every session into JS.
    const agg = client
      .prepare(
        `SELECT
          COALESCE(SUM(total_birras), 0) AS birras_vendidas,
          COALESCE(SUM(total_birras - remaining_birras), 0) AS birras_despachadas,
          COALESCE(SUM(total_paid_usd), 0) AS ventas_usd,
          COALESCE(SUM(total_paid_bs), 0) AS ventas_bs
        FROM beer_sessions
        WHERE business_id = ? AND cashier_id = ? AND created_at >= ?`
      )
      .get(ctx.user.businessId, ctx.user.id, today) as {
      birras_vendidas: number;
      birras_despachadas: number;
      ventas_usd: number;
      ventas_bs: number;
    };

    const productList = await db
      .select()
      .from(products)
      .where(eq(products.businessId, ctx.user.businessId))
      .limit(1);

    const rate = await latestRate(db);

    return {
      birrasVendidas: agg.birras_vendidas,
      birrasDespachadas: agg.birras_despachadas,
      ventasUsd: agg.ventas_usd.toFixed(2),
      ventasBs: agg.ventas_bs.toFixed(2),
      unitPrice: productList[0]?.unitPriceUsd || 0.8,
      exchangeRate: rate,
    };
  }),

  admin: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const client = db.$client as Database.Database;
    const today = Math.floor(startOfDay(new Date()) / 1000);

    // Totals across the whole business, aggregated in SQL.
    const agg = client
      .prepare(
        `SELECT
          COALESCE(SUM(total_birras), 0) AS total_vendidas,
          COALESCE(SUM(total_birras - remaining_birras), 0) AS total_despachadas,
          COALESCE(SUM(total_paid_usd), 0) AS ingresos_usd,
          COALESCE(SUM(total_paid_bs), 0) AS ingresos_bs,
          COUNT(*) FILTER (WHERE status = 'active') AS pulseras_activas,
          COALESCE(SUM(CASE WHEN created_at >= ? THEN total_birras ELSE 0 END), 0) AS birras_hoy,
          COALESCE(SUM(CASE WHEN payment_method = 'cash_usd' THEN 1 ELSE 0 END), 0) AS cash_usd,
          COALESCE(SUM(CASE WHEN payment_method = 'cash_bs' THEN 1 ELSE 0 END), 0) AS cash_bs,
          COALESCE(SUM(CASE WHEN payment_method = 'point_of_sale' THEN 1 ELSE 0 END), 0) AS pos
        FROM beer_sessions
        WHERE business_id = ?`
      )
      .get(today, ctx.user.businessId) as {
      total_vendidas: number;
      total_despachadas: number;
      ingresos_usd: number;
      ingresos_bs: number;
      pulseras_activas: number;
      birras_hoy: number;
      cash_usd: number;
      cash_bs: number;
      pos: number;
    };

    const rate = await latestRate(db);

    const totalPayments = agg.cash_usd + agg.cash_bs + agg.pos || 1;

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
      totalBirrasVendidas: agg.total_vendidas,
      totalBirrasDespachadas: agg.total_despachadas,
      totalIngresosUsd: agg.ingresos_usd.toFixed(2),
      totalIngresosBs: agg.ingresos_bs.toFixed(2),
      pulserasActivas: agg.pulseras_activas,
      birrasHoy: agg.birras_hoy,
      exchangeRate: rate,
      paymentMethods: {
        cashUsd: Math.round((agg.cash_usd / totalPayments) * 100),
        cashBs: Math.round((agg.cash_bs / totalPayments) * 100),
        pos: Math.round((agg.pos / totalPayments) * 100),
      },
      recentTransactions: recentTx,
    };
  }),

  daily: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const sevenDaysAgo = startOfDay(new Date(Date.now() - 6 * 86400000));

    // leftJoin so transactions without a session are still counted, matching
    // the other dashboard endpoints.
    const txData = await db
      .select({
        type: transactions.type,
        quantity: transactions.quantity,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .leftJoin(beerSessions, eq(transactions.sessionId, beerSessions.id))
      .where(
        and(
          sql`${beerSessions.businessId} IS NOT NULL`,
          eq(beerSessions.businessId, ctx.user.businessId),
          gte(transactions.createdAt, new Date(sevenDaysAgo))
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

function startOfDay(d: Date): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

async function latestRate(db: ReturnType<typeof getDb>): Promise<number | string> {
  const rate = await db
    .select()
    .from(exchangeRates)
    .orderBy(sql`${exchangeRates.fetchedAt} DESC`)
    .limit(1);
  return rate[0]?.rateUsdToBs || "40.00";
}
