import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { verifyToken } from "./lib/jwt";
import { getDb } from "./queries/connection";
import { beerSessions } from "@db/schema";
import { buildCardsPdf } from "./qrpdf";

const app = new Hono<{ Bindings: HttpBindings }>();

app.use(bodyLimit({ maxSize: 50 * 1024 * 1024 }));
app.use("/api/trpc/*", async (c) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
  });
});

// Genera un lote nuevo de QR impresos (billeteras en 0) y devuelve el PDF de tarjetas.
// POST /api/qr-pdf?count=100  (Authorization: Bearer <token> de admin o caja)
app.post("/api/qr-pdf", async (c) => {
  const auth = c.req.header("authorization") || "";
  const payload = auth.startsWith("Bearer ") ? await verifyToken(auth.slice(7)) : null;
  if (!payload) return c.json({ error: "No autorizado" }, 401);
  if (payload.role !== "super_admin" && payload.role !== "cashier") return c.json({ error: "Sin permiso" }, 403);

  const count = Math.min(500, Math.max(1, parseInt(c.req.query("count") || "100") || 100));
  const db = getDb();
  const all = await db.select({ id: beerSessions.id }).from(beerSessions);
  let max = 0;
  for (const r of all) {
    const m = r.id.match(/^BIR-(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[1]));
  }
  const codes: string[] = [];
  for (let n = max + 1; n <= max + count; n++) codes.push(`BIR-${String(n).padStart(4, "0")}`);

  db.insert(beerSessions)
    .values(
      codes.map((id) => ({
        id,
        businessId: 1,
        cashierId: payload.userId,
        customerName: null,
        totalBirras: 0,
        remainingBirras: 0,
        paymentMethod: "cash_usd" as const,
        totalPaidUsd: 0,
        totalPaidBs: 0,
        status: "active" as const,
      }))
    )
    .run();

  const pdf = await buildCardsPdf(codes);
  const name = `qr-${codes[0]}-a-${codes[codes.length - 1]}.pdf`;
  return new Response(pdf as any, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}"`,
      "X-QR-First": codes[0],
      "X-QR-Last": codes[codes.length - 1],
    },
  });
});

app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

export default app;

if (env.isProduction) {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite");
  getDb(); // crea esquema y usuarios iniciales si la base esta vacia
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, () => {
    console.log(`Server running on http://0.0.0.0:${port}/`);
  });
}
