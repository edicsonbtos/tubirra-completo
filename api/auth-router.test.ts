import { describe, it, expect } from "vitest";
import { setupDb, makeCaller, callerFactory } from "./test/helpers";
import { getDb } from "./queries/connection";
import { users } from "@db/schema";
import { eq } from "drizzle-orm";
import type { TrpcContext } from "./context";

describe("auth-router", () => {
  it("login succeeds with valid credentials", async () => {
    setupDb();
    const caller = makeCaller(); // public endpoint

    const res = await caller.auth.login.mutate({
      email: "admin@tubirra.ve",
      password: "admin123",
    });

    expect(res.token).toBeTruthy();
    expect(res.user.email).toBe("admin@tubirra.ve");
    expect(res.user.role).toBe("super_admin");
  });

  it("login rejects an inactive user", async () => {
    setupDb();
    const caller = makeCaller();

    await expect(
      caller.auth.login.mutate({
        email: "inactive@tubirra.ve",
        password: "cajera123",
      })
    ).rejects.toThrow(/desactivado/i);
  });

  it("login rejects wrong password", async () => {
    setupDb();
    const caller = makeCaller();

    await expect(
      caller.auth.login.mutate({
        email: "admin@tubirra.ve",
        password: "wrong-password",
      })
    ).rejects.toThrow(/invalidas/i);
  });

  it("register refuses to create another super_admin via client input", async () => {
    const { admin } = setupDb();
    const caller = makeCaller(admin as any);

    // A malicious client tries to escalate by passing role: super_admin.
    const res = await caller.auth.register.mutate({
      name: "Fake Admin",
      email: "fake@tubirra.ve",
      password: "fake12345",
      role: "super_admin",
    });

    expect(res.success).toBe(true);

    const db = getDb();
    const created = db
      .select()
      .from(users)
      .where(eq(users.email, "fake@tubirra.ve"))
      .limit(1)
      .all();

    // Forced down to cashier: no privilege escalation.
    expect(created[0].role).toBe("cashier");
    expect(created[0].businessId).toBe(admin.businessId);
  });

  it("register cannot place the user in a foreign business", async () => {
    const { admin } = setupDb();
    const caller = makeCaller(admin as any);

    await caller.auth.register.mutate({
      name: "Foreign",
      email: "foreign@tubirra.ve",
      password: "foreign1234",
    });

    const db = getDb();
    const created = db
      .select()
      .from(users)
      .where(eq(users.email, "foreign@tubirra.ve"))
      .limit(1)
      .all();

    expect(created[0].businessId).toBe(admin.businessId);
  });

  it("updateUser is scoped to the admin's own business", async () => {
    const { admin, business2 } = setupDb();
    const caller = makeCaller(admin as any);

    // business2 is a super_admin of another business; must not be editable.
    await expect(
      caller.auth.updateUser.mutate({
        id: business2.id,
        name: "Hacked",
      })
    ).rejects.toThrow(/no encontrado/i);

    // The admin's own user IS editable.
    const ok = await caller.auth.updateUser.mutate({
      id: admin.id,
      name: "Admin Renamed",
    });
    expect(ok.success).toBe(true);

    const db = getDb();
    const updated = db
      .select()
      .from(users)
      .where(eq(users.id, admin.id))
      .limit(1)
      .all();
    expect(updated[0].name).toBe("Admin Renamed");
  });

  it("login sets an httpOnly session cookie", async () => {
    const { caller, resHeaders } = makeCallerWithHeaders();
    await caller.auth.login.mutate({
      email: "admin@tubirra.ve",
      password: "admin123",
    });

    const setCookie = resHeaders.get("set-cookie") || "";
    expect(setCookie).toContain("tubirra_session=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Path=/");
  });

  it("createUser refuses to mint a second super_admin", async () => {
    const { admin } = setupDb();
    const caller = makeCaller(admin as any);

    // A business already has an admin; creating another must be blocked.
    await expect(
      caller.auth.createUser.mutate({
        name: "Second Admin",
        email: "second@tubirra.ve",
        password: "second123",
        role: "super_admin",
      })
    ).rejects.toThrow(/administrador/i);
  });

  it("updateUser cannot demote the last super_admin", async () => {
    const { admin } = setupDb();
    const caller = makeCaller(admin as any);

    // Only one super_admin exists; demoting it must be blocked.
    await expect(
      caller.auth.updateUser.mutate({
        id: admin.id,
        role: "cashier",
      })
    ).rejects.toThrow(/no puedes quitar/i);
  });
});

/** makeCaller variant that exposes the response Headers so tests can assert
 *  on Set-Cookie. */
function makeCallerWithHeaders() {
  const resHeaders = new Headers();
  const ctx: TrpcContext = {
    req: new Request("http://localhost"),
    resHeaders,
  };
  const raw = callerFactory(ctx);
  const wrap = (p: any): any =>
    new Proxy(p, {
      get(target, prop) {
        if (prop === "mutate" || prop === "query") {
          return (input?: unknown) => target(input);
        }
        const v = target[prop];
        if (v && (typeof v === "object" || typeof v === "function")) {
          return wrap(v);
        }
        return v;
      },
    });
  return { caller: wrap(raw), resHeaders };
}
