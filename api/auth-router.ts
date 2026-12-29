import { z } from "zod";
import { createRouter, publicQuery, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { users, businesses } from "@db/schema";
import { eq, and } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { createToken } from "./lib/jwt";
import { setSessionCookie, clearSessionCookie } from "./lib/cookies";

/** Count active super_admin accounts in a business (used to protect the last one). */
async function countSuperAdmins(db: ReturnType<typeof getDb>, businessId: number) {
  return db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.role, "super_admin"),
        eq(users.businessId, businessId),
        eq(users.isActive, 1),
      ),
    )
    .all().length;
}

export const authRouter = createRouter({
  login: publicQuery
    .input(
      z.object({
        email: z.string().email(),
        password: z.string().min(1),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const user = await db
        .select()
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);

      if (!user[0]) {
        throw new Error("Credenciales invalidas");
      }

      if (user[0].isActive !== 1) {
        throw new Error("Usuario desactivado. Contacta al administrador.");
      }

      const isValid = await bcrypt.compare(input.password, user[0].passwordHash);
      if (!isValid) {
        throw new Error("Credenciales invalidas");
      }

      // Update last sign in
      await db
        .update(users)
        .set({ lastSignInAt: new Date() })
        .where(eq(users.id, user[0].id));

      const token = await createToken({
        userId: user[0].id,
        email: user[0].email,
        role: user[0].role,
      });

      // Store the token in an httpOnly cookie (not readable by JS, mitigates
      // XSS exfiltration). The client no longer keeps it in localStorage.
      setSessionCookie(ctx.resHeaders, token);

      return {
        // token returned for API clients / non-browser flows; the browser
        // relies on the httpOnly cookie instead of persisting this value.
        token,
        user: {
          id: user[0].id,
          name: user[0].name,
          email: user[0].email,
          role: user[0].role,
          businessId: user[0].businessId,
        },
      };
    }),

  logout: publicQuery.mutation(async ({ ctx }) => {
    clearSessionCookie(ctx.resHeaders);
    return { success: true };
  }),

  me: publicQuery.query(async ({ ctx }) => {
    if (!ctx.user) return null;

    const db = getDb();
    const business = await db
      .select()
      .from(businesses)
      .where(eq(businesses.id, ctx.user.businessId))
      .limit(1);

    return {
      id: ctx.user.id,
      name: ctx.user.name,
      email: ctx.user.email,
      role: ctx.user.role,
      businessId: ctx.user.businessId,
      businessName: business[0]?.name || "",
      isActive: ctx.user.isActive === 1,
    };
  }),

  // Admin-only: creates an operator inside the admin's own business.
  // role/businessId are NOT taken from the client (no privilege escalation):
  // every account created here is a cashier.
  register: adminQuery
    .input(
      z.object({
        name: z.string().min(1),
        email: z.string().email(),
        password: z.string().min(6),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const existing = await db
        .select()
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);

      if (existing[0]) {
        throw new Error("Este email ya esta registrado");
      }

      const hashedPassword = await bcrypt.hash(input.password, 10);

      const result = db.insert(users).values({
        name: input.name,
        email: input.email,
        passwordHash: hashedPassword,
        businessId: ctx.user.businessId,
        role: "cashier",
        isActive: 1,
      }).returning({ id: users.id }).all();

      return { success: true, userId: result[0].id };
    }),

  list: adminQuery.query(async ({ ctx }) => {
    const db = getDb();
    return db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
        businessId: users.businessId,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.businessId, ctx.user.businessId));
  }),

  createUser: adminQuery
    .input(
      z.object({
        name: z.string().min(1),
        email: z.string().email(),
        password: z.string().min(6),
        role: z.enum(["super_admin", "cashier", "bartender"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const existing = await db
        .select()
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);

      if (existing[0]) {
        throw new Error("Este email ya esta registrado");
      }

      // Guard: one super_admin per business. Prevents unbounded privilege
      // escalation — an admin cannot keep minting new super_admin accounts.
      if (input.role === "super_admin") {
        const admins = await countSuperAdmins(db, ctx.user.businessId);
        if (admins > 0) {
          throw new Error("Ya existe un administrador en tu licoreria");
        }
      }

      const hashedPassword = await bcrypt.hash(input.password, 10);

      await db.insert(users).values({
        name: input.name,
        email: input.email,
        passwordHash: hashedPassword,
        businessId: ctx.user.businessId,
        role: input.role,
        isActive: 1,
      });

      return { success: true };
    }),

  updateUser: adminQuery
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        email: z.string().email().optional(),
        role: z.enum(["super_admin", "cashier", "bartender"]).optional(),
        isActive: z.number().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const { id, ...data } = input;

      // Load the target row (scoped to the admin's own business) to decide
      // whether the change would strip the last super_admin.
      const target = await db
        .select({ id: users.id, role: users.role, isActive: users.isActive })
        .from(users)
        .where(and(eq(users.id, id), eq(users.businessId, ctx.user.businessId)))
        .limit(1);

      if (!target[0]) {
        throw new Error("Usuario no encontrado en tu licoreria");
      }

      // If this edit removes super_admin status (via role change or
      // deactivation) and it is the only active super_admin in the business,
      // block it to avoid locking everyone out.
      const losesSuperAdmin =
        target[0].role === "super_admin" &&
        ((data.role !== undefined && data.role !== "super_admin") ||
          (data.isActive !== undefined && data.isActive !== 1));
      if (losesSuperAdmin) {
        const admins = await countSuperAdmins(db, ctx.user.businessId);
        if (admins <= 1) {
          throw new Error("No puedes quitar al último administrador");
        }
      }

      // Scope to the admin's own business to prevent cross-tenant edits.
      const result = await db
        .update(users)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(users.id, id), eq(users.businessId, ctx.user.businessId)));
      if (result.changes === 0) {
        throw new Error("Usuario no encontrado en tu licoreria");
      }
      return { success: true };
    }),
});
