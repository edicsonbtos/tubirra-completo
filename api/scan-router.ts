import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { beerSessions } from "@db/schema";
import { eq } from "drizzle-orm";
import { normalizeCode, PRINTED_RE } from "./qr";

export const scanRouter = createRouter({
  validate: authedQuery
    .input(
      z.object({
        sessionId: z.string(),
        deviceType: z.enum(["cashier", "bar"]),
      })
    )
    .query(async ({ input, ctx }) => {
      const db = getDb();
      const code = normalizeCode(input.sessionId);

      const session = await db
        .select()
        .from(beerSessions)
        .where(eq(beerSessions.id, code))
        .limit(1);

      if (!session[0]) {
        // QR impreso que aun no tiene billetera: caja puede cargarlo (se crea al cargar)
        if (input.deviceType === "cashier" && PRINTED_RE.test(code)) {
          return {
            valid: true, sessionId: code, customerName: null, remainingBirras: 0, totalBirras: 0,
            businessId: ctx.user.businessId, allowedActions: ["add"], isNew: true, error: undefined as string | undefined,
          };
        }
        return { valid: false, error: "QR no valido", sessionId: code };
      }

      if (session[0].businessId !== ctx.user.businessId) {
        return { valid: false, error: "Este QR no pertenece a esta licoreria", sessionId: code };
      }

      if (session[0].status === "cancelled") {
        return { valid: false, error: "Esta billetera esta anulada", sessionId: code };
      }

      // Una billetera en 0 (cerrada) sigue siendo valida: caja puede recargarla.
      const allowedActions =
        input.deviceType === "bar" ? ["subtract"] : ["add", "subtract"];

      return {
        valid: true,
        sessionId: session[0].id,
        customerName: session[0].customerName,
        remainingBirras: session[0].remainingBirras,
        totalBirras: session[0].totalBirras,
        businessId: session[0].businessId,
        allowedActions,
        isNew: false,
        error: undefined as string | undefined,
      };
    }),
});
