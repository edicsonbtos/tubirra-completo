import { createRouter, authedQuery } from "./middleware";
import { getSqlite } from "./queries/connection";
import { beerSessions, transactions, products, exchangeRates } from "@db/schema";
import { eq, and, gte, sql } from "drizzle-orm";
import { getDb } from "./queries/connection";

// Inicio del dia en hora de Venezuela (UTC-4), en segundos unix
function startOfTodayVe(): number {
  const now = Date.now();
  const ve = now - 4 * 3600 * 1000;
  const d = new Date(ve);
  const midnightVe = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + 4 * 3600 * 1000;
  return Math.floor(midnightVe / 1000);
}

export function cuentas(businessId: number) {
  const db = getSqlite();
  const t0 = startOfTodayVe();
  const q = (sqlText: string, ...args: any[]) => (db.prepare(sqlText).get(...args) as any) || {};
  const base = `FROM transactions t JOIN beer_sessions s ON s.id = t.session_id WHERE s.business_id = ?`;
  const cargadasHoy = q(`SELECT COALESCE(SUM(t.quantity),0) AS n ${base} AND t.type IN ('purchase','reload') AND t.created_at >= ?`, businessId, t0).n;
  const despachadasHoy = q(`SELECT COALESCE(SUM(t.quantity),0) AS n ${base} AND t.type = 'dispatch' AND t.created_at >= ?`, businessId, t0).n;
  const cargadasTotal = q(`SELECT COALESCE(SUM(t.quantity),0) AS n ${base} AND t.type IN ('purchase','reload')`, businessId).n;
  const despachadasTotal = q(`SELECT COALESCE(SUM(t.quantity),0) AS n ${base} AND t.type = 'dispatch'`, businessId).n;
  const pend = q(`SELECT COALESCE(SUM(remaining_birras),0) AS n, COUNT(*) AS c FROM beer_sessions WHERE business_id = ? AND remaining_birras > 0 AND status != 'cancelled'`, businessId);
  const dineroHoy = q(`SELECT COALESCE(SUM(t.amount_usd),0) AS usd, COALESCE(SUM(t.amount_bs),0) AS bs ${base} AND t.type IN ('purchase','reload') AND t.created_at >= ?`, businessId, t0);
  const dineroTotal = q(`SELECT COALESCE(SUM(t.amount_usd),0) AS usd, COALESCE(SUM(t.amount_bs),0) AS bs ${base} AND t.type IN ('purchase','reload')`, businessId);
  return {
    cargadasHoy, despachadasHoy, cargadasTotal, despachadasTotal,
    pendientes: pend.n, billeterasConSaldo: pend.c,
    dineroHoyUsd: Number(dineroHoy.usd).toFixed(2), dineroHoyBs: Number(dineroHoy.bs).toFixed(2),
    dineroTotalUsd: Number(dineroTotal.usd).toFixed(2), dineroTotalBs: Number(dineroTotal.bs).toFixed(2),
  };
}

export const dashboardRouter = createRouter({
  cuentas: authedQuery.query(({ ctx }) => cuentas(ctx.user.businessId)),

  cashier: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const c = cuentas(ctx.user.businessId);
    const productList = await db.select().from(products).where(eq(products.businessId, ctx.user.businessId)).limit(1);
    const rate = await db.select().from(exchangeRates).orderBy(sql`${exchangeRates.fetchedAt} DESC`, sql`${exchangeRates.id} DESC`).limit(1);
    return {
      birrasVendidas: c.cargadasHoy,
      birvasDespachadas: c.despachadasHoy,
      ventasUsd: c.dineroHoyUsd,
      ventasBs: c.dineroHoyBs,
      unitPrice: productList[0]?.unitPriceUsd || 0.8,
      exchangeRate: rate[0]?.rateUsdToBs || 40,
    };
  }),

  admin: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const c = cuentas(ctx.user.businessId);
    const rate = await db.select().from(exchangeRates).orderBy(sql`${exchangeRates.fetchedAt} DESC`, sql`${exchangeRates.id} DESC`).limit(1);
    const allSessions = await db.select().from(beerSessions).where(eq(beerSessions.businessId, ctx.user.businessId));
    const cashUsd = allSessions.filter((s) => s.paymentMethod === "cash_usd").length;
    const cashBs = allSessions.filter((s) => s.paymentMethod === "cash_bs").length;
    const pos = allSessions.filter((s) => s.paymentMethod === "point_of_sale").length;
    const totalPayments = cashUsd + cashBs + pos || 1;
    const recentTx = await db
      .select()
      .from(transactions)
      .innerJoin(beerSessions, eq(transactions.sessionId, beerSessions.id))
      .where(eq(beerSessions.businessId, ctx.user.businessId))
      .orderBy(sql`${transactions.createdAt} DESC`)
      .limit(10);
    return {
      totalBirrasVendidas: c.cargadasTotal,
      totalBirrasDespachadas: c.despachadasTotal,
      totalIngresosUsd: c.dineroTotalUsd,
      totalIngresosBs: c.dineroTotalBs,
      pulserasActivas: c.billeterasConSaldo,
      birrasHoy: c.cargadasHoy,
      exchangeRate: rate[0]?.rateUsdToBs || "40.00",
      paymentMethods: {
        cashUsd: Math.round((cashUsd / totalPayments) * 100),
        cashBs: Math.round((cashBs / totalPayments) * 100),
        pos: Math.round((pos / totalPayments) * 100),
      },
      recentTransactions: recentTx.map((r) => r.transactions),
    };
  }),

  daily: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const txData = await db
      .select({ type: transactions.type, quantity: transactions.quantity, createdAt: transactions.createdAt })
      .from(transactions)
      .innerJoin(beerSessions, eq(transactions.sessionId, beerSessions.id))
      .where(and(eq(beerSessions.businessId, ctx.user.businessId), gte(transactions.createdAt, sevenDaysAgo)))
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
      if (tx.type === "purchase" || tx.type === "reload") days[key].ventas += tx.quantity;
      if (tx.type === "dispatch") days[key].despachos += tx.quantity;
    }
    return Object.values(days);
  }),
});
