import { SignJWT, jwtVerify } from "jose";
import { env } from "./env";

// The secret is mandatory (see env.ts). There is intentionally NO hardcoded
// fallback: a leaked default secret would let anyone forge tokens.
const SECRET_KEY = new TextEncoder().encode(env.jwtSecret);

export type TokenPayload = {
  userId: number;
  email: string;
  role: string;
};

export async function createToken(payload: TokenPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .setIssuedAt()
    .sign(SECRET_KEY);
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY, {
      clockTolerance: 60,
    });
    return payload as TokenPayload;
  } catch {
    return null;
  }
}
