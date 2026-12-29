import type { FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch";
import type { User } from "@db/schema";
import { verifyToken } from "./lib/jwt";
import { getDb } from "./queries/connection";
import { users } from "@db/schema";
import { eq } from "drizzle-orm";
import { SESSION_COOKIE } from "./lib/cookies";

export type TrpcContext = {
  req: Request;
  resHeaders: Headers;
  user?: User;
};

/** Resolve the bearer token from the httpOnly session cookie (primary) or the
 *  Authorization header (fallback for non-browser API clients). */
function extractToken(req: Request): string | null {
  const cookie = req.headers.get("cookie") || "";
  for (const part of cookie.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) {
      return decodeURIComponent(rest.join("=")) || null;
    }
  }
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  return null;
}

export async function createContext(
  opts: FetchCreateContextFnOptions,
): Promise<TrpcContext> {
  const ctx: TrpcContext = { req: opts.req, resHeaders: opts.resHeaders };

  try {
    const token = extractToken(opts.req);
    if (token) {
      const payload = await verifyToken(token);
      if (payload) {
        const db = getDb();
        const user = await db
          .select()
          .from(users)
          .where(eq(users.id, payload.userId))
          .limit(1);
        // Reject deactivated users: a disabled account must not be usable,
        // even with a still-valid token.
        if (user[0] && user[0].isActive === 1) {
          ctx.user = user[0];
        }
      }
    }
  } catch {
    // Authentication is optional here
  }

  return ctx;
}
