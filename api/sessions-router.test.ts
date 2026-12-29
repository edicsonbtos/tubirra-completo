import { describe, it, expect } from "vitest";
import { setupDb, makeCaller, seedSession } from "./test/helpers";
import { getDb } from "./queries/connection";
import { beerSessions } from "@db/schema";
import { eq } from "drizzle-orm";

describe("sessions-router", () => {
  it("create computes totals server-side and ignores client money", async () => {
    const { cashier } = setupDb();
    const caller = makeCaller(cashier as any);

    // Client tries to pass an absurd (forged) total.
    const res = await caller.sessions.create.mutate({
      quantity: 6,
      paymentMethod: "cash_usd",
      totalPaidUsd: 99999,
      totalPaidBs: 99999,
    });

    // Server computes from product price: 6 * $0.80 = $4.80
    expect(res.totalUsd).toBeCloseTo(4.8, 5);
    expect(res.unitPrice).toBeCloseTo(0.8, 5);

    const db = getDb();
    const session = db
      .select()
      .from(beerSessions)
      .where(eq(beerSessions.id, res.sessionId))
      .limit(1)
      .all();
    expect(session[0].totalPaidUsd).toBeCloseTo(4.8, 5);
    expect(session[0].totalPaidBs).toBeCloseTo(192.0, 5);
  });

  it("create rejects quantity over the cap", async () => {
    const { cashier } = setupDb();
    const caller = makeCaller(cashier as any);

    await expect(
      caller.sessions.create.mutate({
        quantity: 9999,
        paymentMethod: "cash_usd",
      })
    ).rejects.toThrow();
  });

  it("cashier can reload; bartender cannot (role gate)", async () => {
    const { cashier, bartender } = setupDb();
    const sessionId = seedSession(1, 5);

    const cashierCaller = makeCaller(cashier as any);
    const reload = await cashierCaller.sessions.reload.mutate({
      sessionId,
      quantity: 2,
      paymentMethod: "cash_usd",
    });
    expect(reload.newRemaining).toBe(7);

    const bartenderCaller = makeCaller(bartender as any);
    await expect(
      bartenderCaller.sessions.reload.mutate({
        sessionId,
        quantity: 1,
        paymentMethod: "cash_usd",
      })
    ).rejects.toThrow(/insufficient permissions|forbidden/i);
  });

  it("dispatch is atomic: concurrent dispatches do not oversell", async () => {
    const { bartender } = setupDb();
    const sessionId = seedSession(1, 5); // only 5 birras
    const caller = makeCaller(bartender as any);

    // Fire 7 dispatches concurrently; only 5 can succeed.
    const results = await Promise.allSettled(
      Array.from({ length: 7 }, () =>
        caller.sessions.dispatch.mutate({ sessionId, quantity: 1 })
      )
    );

    const ok = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r) => r.status === "rejected");

    expect(ok.length).toBe(5);
    expect(failed.length).toBe(2);

    const db = getDb();
    const session = db
      .select()
      .from(beerSessions)
      .where(eq(beerSessions.id, sessionId))
      .limit(1)
      .all();
    expect(session[0].remainingBirras).toBe(0);
    expect(session[0].status).toBe("closed");
  });

  it("dispatch rejects when insufficient stock", async () => {
    const { bartender } = setupDb();
    // 3 birras: drain 1 (leaves 2, still active), then try to dispatch 3.
    const sessionId = seedSession(1, 3);
    const caller = makeCaller(bartender as any);

    await caller.sessions.dispatch.mutate({ sessionId, quantity: 1 });
    await expect(
      caller.sessions.dispatch.mutate({ sessionId, quantity: 3 })
    ).rejects.toThrow(/insuficiente/i);
  });

  it("dispatch closes the session at zero", async () => {
    const { bartender } = setupDb();
    const sessionId = seedSession(1, 3);
    const caller = makeCaller(bartender as any);

    const res = await caller.sessions.dispatch.mutate({
      sessionId,
      quantity: 3,
    });
    expect(res.newRemaining).toBe(0);

    const db = getDb();
    const session = db
      .select()
      .from(beerSessions)
      .where(eq(beerSessions.id, sessionId))
      .limit(1)
      .all();
    expect(session[0].status).toBe("closed");
    expect(session[0].closedAt).toBeTruthy();
  });

  it("cashier cannot dispatch (role gate)", async () => {
    const { cashier } = setupDb();
    const sessionId = seedSession(1, 5);
    const caller = makeCaller(cashier as any);

    await expect(
      caller.sessions.dispatch.mutate({ sessionId, quantity: 1 })
    ).rejects.toThrow(/insufficient permissions|forbidden/i);
  });

  it("createTest is admin-only", async () => {
    const { admin, cashier } = setupDb();

    const adminCaller = makeCaller(admin as any);
    const testRes = await adminCaller.sessions.createTest.mutate({ quantity: 3 });
    expect(testRes.sessionId.startsWith("BIR-TEST-")).toBe(true);

    const cashierCaller = makeCaller(cashier as any);
    await expect(
      cashierCaller.sessions.createTest.mutate({ quantity: 1 })
    ).rejects.toThrow(/insufficient permissions|forbidden/i);
  });

  it("getById is scoped to the user's business", async () => {
    const { admin, business2 } = setupDb();
    const sessionId = seedSession(1, 5);

    const adminCaller = makeCaller(admin as any);
    const mine = await adminCaller.sessions.getById.query({ id: sessionId });
    expect(mine?.id).toBe(sessionId);

    const otherCaller = makeCaller(business2 as any);
    const foreign = await otherCaller.sessions.getById.query({ id: sessionId });
    expect(foreign).toBeNull();
  });
});
