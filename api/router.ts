import { authRouter } from "./auth-router";
import { productsRouter } from "./products-router";
import { sessionsRouter } from "./sessions-router";
import { transactionsRouter } from "./transactions-router";
import { dashboardRouter } from "./dashboard-router";
import { scanRouter } from "./scan-router";
import { exchangeRouter } from "./exchange-router";
import { createRouter, publicQuery } from "./middleware";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  products: productsRouter,
  sessions: sessionsRouter,
  transactions: transactionsRouter,
  dashboard: dashboardRouter,
  scan: scanRouter,
  exchange: exchangeRouter,
});

export type AppRouter = typeof appRouter;
