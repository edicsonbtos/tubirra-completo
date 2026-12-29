import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";

const app = new Hono<{ Bindings: HttpBindings }>();

// --- Security headers -------------------------------------------------------
// A small helmet-style middleware: no extra dependency, applied to every
// response (including the SPA static files served in production).
app.use("*", async (c, next) => {
  await next();
  const h = c.res.headers;
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "DENY");
  h.set("Referrer-Policy", "no-referrer");
  h.set("X-XSS-Protection", "1; mode=block");
  h.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  );
  // API JSON responses should never be cached.
  if (c.req.path.startsWith("/api/")) {
    h.set("Cache-Control", "no-store");
  }
});

app.use(bodyLimit({ maxSize: 50 * 1024 * 1024 }));

// --- Login rate limit (in-memory, per IP+email) ------------------------------
// Brute-force protection for the auth endpoint. 10 attempts per 15 min.
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX = 10;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function loginRateKey(c: { req: { raw: Request } }) {
  const ip =
    (c.req.raw.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      c.req.raw.headers.get("x-real-ip") ||
      "unknown");
  return ip;
}

app.use("/api/trpc/auth.login", async (c, next) => {
  const key = loginRateKey(c);
  const now = Date.now();
  let bucket = loginAttempts.get(key);
  if (!bucket || bucket.resetAt < now) {
    bucket = { count: 0, resetAt: now + LOGIN_WINDOW_MS };
    loginAttempts.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > LOGIN_MAX) {
    const retry = Math.ceil((bucket.resetAt - now) / 1000);
    return c.json(
      { error: "Demasiados intentos. Intenta en unos minutos." },
      429,
      { "Retry-After": String(retry) },
    );
  }
  return next();
});

app.use("/api/trpc/*", async (c) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
  });
});
app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

export default app;

if (env.isProduction) {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite");
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  serve({ fetch: app.fetch, port }, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}
