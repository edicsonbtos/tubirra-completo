import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { beerSessions, transactions, products } from "@db/schema";
import { eq, and, desc } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { normalizeCode, PRINTED_RE } from "./qr";

const nanoid = customAlphabet("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", 8);

export const sessionsRouter = createRouter({
  // Crear nueva sesion (desde caja - venta nueva)
  create: authedQuery
    .input(
      z.object({
        customerName: z.string().optional(),
        quantity: z.number().min(1),
        paymentMethod: z.enum(["cash_bs", "cash_usd", "point_of_sale"]),
        totalPaidUsd: z.coerce.number(),
        totalPaidBs: z.coerce.number(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const sessionId = `BIR-${nanoid()}`;

      // Get product to calculate prices
      const productList = await db
        .select()
        .from(products)
        .where(eq(products.businessId, ctx.user.businessId))
        .limit(1);

      if (!productList[0]) {
        throw new Error("No hay productos configurados");
      }

      const unitPrice = productList[0].unitPriceUsd;
      const unitPriceBs = productList[0].unitPriceBs;
      const totalUsd = unitPrice * input.quantity;
      const totalBs = unitPriceBs * input.quantity;

      // Create session
      db.insert(beerSessions).values({
        id: sessionId,
        businessId: ctx.user.businessId,
        cashierId: ctx.user.id,
        customerName: input.customerName || null,
        totalBirras: input.quantity,
        remainingBirras: input.quantity,
        paymentMethod: input.paymentMethod,
        totalPaidUsd: totalUsd,
        totalPaidBs: totalBs,
        status: "active",
      }).run();

      // Create transaction record
      db.insert(transactions).values({
        sessionId,
        type: "purchase",
        quantity: input.quantity,
        operatorId: ctx.user.id,
        deviceType: "cashier",
        unitPriceUsd: unitPrice,
        unitPriceBs,
        amountUsd: totalUsd,
        amountBs: totalBs,
      }).run();

      return { sessionId, totalUsd, unitPrice };
    }),

  // Recargar birras a sesion existente (desde caja)
  reload: authedQuery
    .input(
      z.object({
        sessionId: z.string(),
        quantity: z.number().min(1),
        paymentMethod: z.enum(["cash_bs", "cash_usd", "point_of_sale"]),
        totalPaidUsd: z.coerce.number(),
        totalPaidBs: z.coerce.number(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();

      const session = await db
        .select()
        .from(beerSessions)
        .where(
          and(
            eq(beerSessions.id, normalizeCode(input.sessionId)),
            eq(beerSessions.businessId, ctx.user.businessId)
          )
        )
        .limit(1);

      if (!session[0]) {
        throw new Error("Sesion no encontrada o no pertenece a esta licoreria");
      }

      if (session[0].status === "cancelled") {
        throw new Error("Esta billetera esta anulada");
      }

      const productList = await db.select().from(products).where(eq(products.businessId, ctx.user.businessId)).limit(1);
      const unitPriceUsd = productList[0]?.unitPriceUsd ?? 0.8;
      const unitPriceBs = productList[0]?.unitPriceBs ?? 900;
      const addUsd = unitPriceUsd * input.quantity;
      const addBs = unitPriceBs * input.quantity;

      const newTotal = session[0].totalBirras + input.quantity;
      const newRemaining = session[0].remainingBirras + input.quantity;

      await db
        .update(beerSessions)
        .set({
          totalBirras: newTotal,
          remainingBirras: newRemaining,
          status: "active",
          closedAt: null,
          totalPaidUsd: (session[0].totalPaidUsd || 0) + addUsd,
          totalPaidBs: (session[0].totalPaidBs || 0) + addBs,
          updatedAt: new Date(),
        })
        .where(eq(beerSessions.id, normalizeCode(input.sessionId)));

      db.insert(transactions).values({
        sessionId: normalizeCode(input.sessionId),
        type: "reload",
        quantity: input.quantity,
        operatorId: ctx.user.id,
        deviceType: "cashier",
        unitPriceUsd,
        unitPriceBs,
        amountUsd: addUsd,
        amountBs: addBs,
      }).run();

      return {
        success: true,
        newRemaining,
        sessionId: normalizeCode(input.sessionId),
      };
    }),

  // Cargar birras a un QR (impreso o existente) desde caja: primera compra o recarga
  charge: authedQuery
    .input(
      z.object({
        code: z.string().min(1),
        quantity: z.number().int().min(1).max(500),
        paymentMethod: z.enum(["cash_bs", "cash_usd", "point_of_sale"]).default("cash_usd"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const code = normalizeCode(input.code);
      const productList = await db.select().from(products).where(eq(products.businessId, ctx.user.businessId)).limit(1);
      const unitPriceUsd = productList[0]?.unitPriceUsd ?? 0.8;
      const unitPriceBs = productList[0]?.unitPriceBs ?? 900;
      const usd = unitPriceUsd * input.quantity;
      const bs = unitPriceBs * input.quantity;

      const found = await db.select().from(beerSessions)
        .where(and(eq(beerSessions.id, code), eq(beerSessions.businessId, ctx.user.businessId))).limit(1);

      if (!found[0]) {
        if (!PRINTED_RE.test(code)) throw new Error("QR no valido");
        db.insert(beerSessions).values({
          id: code, businessId: ctx.user.businessId, cashierId: ctx.user.id,
          totalBirras: input.quantity, remainingBirras: input.quantity,
          paymentMethod: input.paymentMethod, totalPaidUsd: usd, totalPaidBs: bs, status: "active",
        }).run();
        db.insert(transactions).values({ sessionId: code, type: "purchase", quantity: input.quantity, operatorId: ctx.user.id, deviceType: "cashier", unitPriceUsd, unitPriceBs, amountUsd: usd, amountBs: bs }).run();
        return { sessionId: code, added: input.quantity, newRemaining: input.quantity, isReload: false, totalUsd: usd, totalBs: bs };
      }

      const s = found[0];
      if (s.status === "cancelled") throw new Error("Esta billetera esta anulada");
      const isReload = s.totalBirras > 0;
      const newRemaining = s.remainingBirras + input.quantity;
      db.update(beerSessions).set({
        totalBirras: s.totalBirras + input.quantity,
        remainingBirras: newRemaining,
        totalPaidUsd: (s.totalPaidUsd || 0) + usd,
        totalPaidBs: (s.totalPaidBs || 0) + bs,
        paymentMethod: input.paymentMethod,
        status: "active",
        closedAt: null,
        updatedAt: new Date(),
      }).where(eq(beerSessions.id, code)).run();
      db.insert(transactions).values({ sessionId: code, type: isReload ? "reload" : "purchase", quantity: input.quantity, operatorId: ctx.user.id, deviceType: "cashier", unitPriceUsd, unitPriceBs, amountUsd: usd, amountBs: bs }).run();
      return { sessionId: code, added: input.quantity, newRemaining, isReload, totalUsd: usd, totalBs: bs };
    }),

  // Despachar birras (desde barra)
  dispatch: authedQuery
    .input(
      z.object({
        sessionId: z.string(),
        quantity: z.number().min(1),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();

      const session = await db
        .select()
        .from(beerSessions)
        .where(
          and(
            eq(beerSessions.id, normalizeCode(input.sessionId)),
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

      if (session[0].remainingBirras < input.quantity) {
        throw new Error("Saldo insuficiente");
      }

      const newRemaining = session[0].remainingBirras - input.quantity;
      const newStatus = "active"; // en 0 sigue activa para poder recargarla

      await db
        .update(beerSessions)
        .set({
          remainingBirras: newRemaining,
          status: newStatus as "active" | "closed" | "cancelled",
          closedAt: newRemaining === 0 ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(beerSessions.id, normalizeCode(input.sessionId)));

      db.insert(transactions).values({
        sessionId: normalizeCode(input.sessionId),
        type: "dispatch",
        quantity: input.quantity,
        operatorId: ctx.user.id,
        deviceType: "bar",
      }).run();

      return {
        success: true,
        newRemaining,
        sessionId: normalizeCode(input.sessionId),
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
            eq(beerSessions.id, normalizeCode(input.id)),
            eq(beerSessions.businessId, ctx.user.businessId)
          )
        )
        .limit(1);

      if (!session[0]) return null;

      const txList = await db
        .select()
        .from(transactions)
        .where(eq(transactions.sessionId, normalizeCode(input.id)))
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

  // Generar QR de prueba (para admin)
  createTest: authedQuery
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
