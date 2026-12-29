import { z } from "zod";
import { createRouter, authedQuery, cashierQuery, barQuery, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { beerSessions, transactions, products } from "@db/schema";
import { eq, and, desc } from "drizzle-orm";
import type Database from "better-sqlite3";
import { customAlphabet } from "nanoid";

const nanoid = customAlphabet("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", 8);

const MAX_QUANTITY = 100;
const paymentMethod = z.enum([
  "cash_bs",
  "cash_usd",
  "point_of_sale",
]);

/** Load the first active product of the user's business. */
async function getActiveProduct(db: ReturnType<typeof getDb>, businessId: number) {
  const rows = await db
    .select()
    .from(products)
    .where(
      and(
        eq(products.businessId, businessId),
        eq(products.isActive, 1)
      )
    )
    .limit(1);
  return rows[0] ?? null;
}

export const sessionsRouter = createRouter({
  // Crear nueva sesion (desde caja - venta nueva)
  create: cashierQuery
    .input(
      z.object({
        customerName: z.string().optional(),
        quantity: z.number().min(1).max(MAX_QUANTITY),
        paymentMethod,
        // Accepted but IGNORED: the server computes the total from the price.
        totalPaidUsd: z.coerce.number().optional().default(0),
        totalPaidBs: z.coerce.number().optional().default(0),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const sessionId = `BIR-${nanoid()}`;

      const product = await getActiveProduct(db, ctx.user.businessId);
      if (!product) {
        throw new Error("No hay productos configurados");
      }

      // Server-side total: never trust the client for money.
      const totalUsd = product.unitPriceUsd * input.quantity;
      const totalPaidUsd = totalUsd;
      const totalPaidBs = product.unitPriceBs * input.quantity;

      db.insert(beerSessions).values({
        id: sessionId,
        businessId: ctx.user.businessId,
        cashierId: ctx.user.id,
        customerName: input.customerName || null,
        totalBirras: input.quantity,
        remainingBirras: input.quantity,
        paymentMethod: input.paymentMethod,
        totalPaidUsd,
        totalPaidBs,
        status: "active",
      }).run();

      db.insert(transactions).values({
        sessionId,
        type: "purchase",
        quantity: input.quantity,
        operatorId: ctx.user.id,
        deviceType: "cashier",
      }).run();

      return { sessionId, totalUsd, unitPrice: product.unitPriceUsd };
    }),

  // Recargar birras a sesion existente (desde caja)
  reload: cashierQuery
    .input(
      z.object({
        sessionId: z.string().min(1),
        quantity: z.number().min(1).max(MAX_QUANTITY),
        paymentMethod,
        // Accepted for revenue bookkeeping; totals are recomputed server-side.
        totalPaidUsd: z.coerce.number().optional().default(0),
        totalPaidBs: z.coerce.number().optional().default(0),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();

      const session = await db
        .select()
        .from(beerSessions)
        .where(
          and(
            eq(beerSessions.id, input.sessionId),
            eq(beerSessions.businessId, ctx.user.businessId)
          )
        )
        .limit(1);

      if (!session[0]) {
        throw new Error("Sesion no encontrada o no pertenece a esta licoreria");
      }

      if (session[0].status !== "active") {
        throw new Error("Esta sesion no esta activa");
      }

      const product = await getActiveProduct(db, ctx.user.businessId);
      const unitPriceUsd = product?.unitPriceUsd ?? session[0].totalPaidUsd / session[0].totalBirras;
      const unitPriceBs = product?.unitPriceBs ?? session[0].totalPaidBs / session[0].totalBirras;
      const revenueUsd = input.totalPaidUsd > 0 ? input.totalPaidUsd : unitPriceUsd * input.quantity;
      const revenueBs = input.totalPaidBs > 0 ? input.totalPaidBs : unitPriceBs * input.quantity;

      const client = db.$client as Database.Database;

      // Atomic: the read-modify-write of totals and the transaction insert are
      // serialized inside a single better-sqlite3 transaction so concurrent
      // reloads cannot interleave (mirrors the dispatch guard).
      const outcome = client.transaction(() => {
        const row = client
          .prepare(
            "SELECT total_birras, remaining_birras, total_paid_usd, total_paid_bs FROM beer_sessions WHERE id = ? AND business_id = ? AND status = 'active'"
          )
          .get(input.sessionId, ctx.user.businessId) as
          | {
              total_birras: number;
              remaining_birras: number;
              total_paid_usd: number;
              total_paid_bs: number;
            }
          | undefined;

        if (!row) return { ok: false };

        const newTotal = row.total_birras + input.quantity;
        const newRemaining = row.remaining_birras + input.quantity;

        // drizzle stores timestamps as integer seconds (mode: "timestamp"),
        // so raw writes must use seconds, not ISO strings.
        const now = Math.floor(Date.now() / 1000);

        client
          .prepare(
            "UPDATE beer_sessions SET total_birras = ?, remaining_birras = ?, total_paid_usd = ?, total_paid_bs = ?, updated_at = ? WHERE id = ? AND status = 'active'"
          )
          .run(
            newTotal,
            newRemaining,
            row.total_paid_usd + revenueUsd,
            row.total_paid_bs + revenueBs,
            now,
            input.sessionId,
          );

        client
          .prepare(
            "INSERT INTO transactions (session_id, type, quantity, revenue_usd, revenue_bs, operator_id, device_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(
            input.sessionId,
            "reload",
            input.quantity,
            revenueUsd,
            revenueBs,
            ctx.user.id,
            "cashier",
            now,
          );

        return { ok: true, newRemaining, newTotal };
      })();

      if (!outcome.ok) {
        throw new Error("Esta sesion no esta activa");
      }

      return {
        success: true,
        newRemaining: outcome.newRemaining,
        sessionId: input.sessionId,
      };
    }),

  // Despachar birras (desde barra)
  dispatch: barQuery
    .input(
      z.object({
        sessionId: z.string().min(1),
        quantity: z.number().min(1).max(MAX_QUANTITY),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();

      const session = await db
        .select()
        .from(beerSessions)
        .where(
          and(
            eq(beerSessions.id, input.sessionId),
            eq(beerSessions.businessId, ctx.user.businessId)
          )
        )
        .limit(1);

      if (!session[0]) {
        throw new Error("QR no valido - no pertenece a esta licoreria");
      }

      if (session[0].status !== "active") {
        throw new Error("Esta sesion no esta activa");
      }

      // Atomic: better-sqlite3 is synchronous, so a transaction serializes the
      // decrement. The UPDATE computes the new value in SQL (remaining - qty)
      // and only applies when enough stock remains, so concurrent dispatches
      // cannot oversell.
      const client = db.$client as Database.Database;
      // drizzle stores timestamps as integer seconds (mode: "timestamp"), so
      // raw writes must use seconds, not ISO strings.
      const now = Math.floor(Date.now() / 1000);
      const outcome = client.transaction(() => {
        const upd = client
          .prepare(
            "UPDATE beer_sessions SET remaining_birras = remaining_birras - ?, updated_at = ? WHERE id = ? AND business_id = ? AND status = 'active' AND remaining_birras >= ?"
          )
          .run(
            input.quantity,
            now,
            input.sessionId,
            ctx.user.businessId,
            input.quantity
          );

        if (upd.changes === 0) {
          return { ok: false };
        }

        const after = client
          .prepare(
            "SELECT remaining_birras FROM beer_sessions WHERE id = ?"
          )
          .get(input.sessionId) as { remaining_birras: number } | undefined;

        const newRemaining = after?.remaining_birras ?? 0;
        if (newRemaining === 0) {
          client
            .prepare(
              "UPDATE beer_sessions SET status = 'closed', closed_at = ? WHERE id = ?"
            )
            .run(now, input.sessionId);
        }
        return { ok: true, newRemaining };
      })();

      if (!outcome.ok) {
        throw new Error("Saldo insuficiente");
      }

      db.insert(transactions).values({
        sessionId: input.sessionId,
        type: "dispatch",
        quantity: input.quantity,
        operatorId: ctx.user.id,
        deviceType: "bar",
      }).run();

      return {
        success: true,
        newRemaining: outcome.newRemaining,
        sessionId: input.sessionId,
        customerName: session[0].customerName,
        totalBirras: session[0].totalBirras,
      };
    }),

  // Obtener detalle de sesion
  getById: authedQuery
    .input(z.object({ id: z.string() }))
    .query(async ({ input, ctx }) => {
      const db = getDb();
      const session = await db
        .select()
        .from(beerSessions)
        .where(
          and(
            eq(beerSessions.id, input.id),
            eq(beerSessions.businessId, ctx.user.businessId)
          )
        )
        .limit(1);

      if (!session[0]) return null;

      const txList = await db
        .select()
        .from(transactions)
        .where(eq(transactions.sessionId, input.id))
        .orderBy(desc(transactions.createdAt));

      return { ...session[0], transactions: txList };
    }),

  // Listar sesiones activas
  listActive: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const result = await db
      .select()
      .from(beerSessions)
      .where(
        and(
          eq(beerSessions.businessId, ctx.user.businessId),
          eq(beerSessions.status, "active")
        )
      )
      .orderBy(desc(beerSessions.updatedAt));
    return result;
  }),

  // Generar QR de prueba (solo admin)
  createTest: adminQuery
    .input(
      z.object({
        quantity: z.number().min(1).max(50),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const sessionId = `BIR-TEST-${nanoid()}`;

      db.insert(beerSessions).values({
        id: sessionId,
        businessId: ctx.user.businessId,
        cashierId: ctx.user.id,
        customerName: "PRUEBA",
        totalBirras: input.quantity,
        remainingBirras: input.quantity,
        paymentMethod: "cash_usd",
        totalPaidUsd: 0,
        totalPaidBs: 0,
        status: "active",
      }).run();

      return { sessionId };
    }),
});
