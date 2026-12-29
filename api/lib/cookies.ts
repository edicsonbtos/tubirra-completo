import { serialize, type CookieOptions } from "hono/utils/cookie";

export const SESSION_COOKIE = "tubirra_session";

function isLocalhost(headers: Headers): boolean {
  const host = headers.get("host") || "";
  return host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
}

/**
 * Cookie options for the session token. httpOnly so JavaScript cannot read it
 * (mitigates XSS token exfiltration). secure is enabled off-localhost so the
 * token is never sent over plain HTTP in any non-local deployment.
 */
export function getSessionCookieOptions(headers: Headers): CookieOptions {
  const localhost = isLocalhost(headers);

  return {
    httpOnly: true,
    path: "/",
    sameSite: localhost ? "Lax" : "None",
    secure: !localhost,
    // 7 days, matching the JWT lifetime.
    maxAge: 7 * 24 * 60 * 60,
  };
}

/** Attach the Set-Cookie header that stores the session token. */
export function setSessionCookie(headers: Headers, token: string): void {
  headers.set(
    "Set-Cookie",
    serialize(SESSION_COOKIE, token, getSessionCookieOptions(headers)),
  );
}

/** Attach a Set-Cookie header that immediately expires the session cookie. */
export function clearSessionCookie(headers: Headers): void {
  const opts = getSessionCookieOptions(headers);
  const expired = serialize(SESSION_COOKIE, "", { ...opts, maxAge: 0 });
  headers.set("Set-Cookie", expired);
}
