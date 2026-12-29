import "dotenv/config";

/** Required in every environment (dev included): a missing value is a hard failure. */
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Required only in production. In dev it returns "" so the app can boot with
 * local defaults, but callers must not use the empty string for real auth.
 */
function requiredInProd(name: string): string {
  const value = process.env[name];
  if (!value && process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value ?? "";
}

export const env = {
  appId: requiredInProd("APP_ID"),
  appSecret: requiredInProd("APP_SECRET"),
  jwtSecret: required("JWT_SECRET"),
  isProduction: process.env.NODE_ENV === "production",
  databaseUrl: required("DATABASE_URL"),
  // Kimi OAuth is not wired into the active routers; keep optional.
  kimiAuthUrl: requiredInProd("KIMI_AUTH_URL"),
  kimiOpenUrl: requiredInProd("KIMI_OPEN_URL"),
  ownerUnionId: process.env.OWNER_UNION_ID ?? "",
};
