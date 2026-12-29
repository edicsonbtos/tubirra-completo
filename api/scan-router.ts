import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { beerSessions } from "@db/schema";
import { eq } from "drizzle-orm";
import { parseSessionId } from "./lib/session-id";

export const scanRouter = createRouter({
  validate: authedQuery
    .input(
      z.object({
        // Accepts the raw scanned payload (id or URL); parsed server-side.
        sessionId: z.string(),
        deviceType: z.enum(["cashier", "bar"]),
      })
    )
    .query(async ({ input, ctx }) => {
      const db = getDb();

      // Normalize whatever was scanned (bare id or /s/<id> URL) into an id.
      const sessionId = parseSessionId(input.sessionId);
      if (!sessionId) {
        return {
          valid: false,
          error: "QR no valido",
          sessionId: input.sessionId,
        };
      }

      const session = await db
        .select()
        .from(beerSessions)
        .where(eq(beerSessions.id, sessionId))
        .limit(1);

      if (!session[0]) {
        return {
          valid: false,
          error: "QR no valido",
          sessionId: sessionId,
        };
      }

      // Check business
      if (session[0].businessId !== ctx.user.businessId) {
        return {
          valid: false,
          error: "Este QR no pertenece a esta licoreria",
          sessionId: input.sessionId,
        };
      }

      if (session[0].status !== "active") {
        return {
          valid: false,
          error: `Esta sesion esta ${session[0].status}`,
          sessionId: input.sessionId,
        };
      }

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
      };
    }),
});
