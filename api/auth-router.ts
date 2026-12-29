import { z } from "zod";
import { createRouter, publicQuery, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { users, businesses } from "@db/schema";
import { eq, and } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { createToken } from "./lib/jwt";

export const authRouter = createRouter({
  login: publicQuery
    .input(
      z.object({
        email: z.string().email(),
        password: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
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

      return {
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
