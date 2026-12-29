import { describe, it, expect } from "vitest";
import { setupDb, makeCaller, seedSession } from "./test/helpers";

describe("scan-router", () => {
  it("validate returns valid for a matching active session", async () => {
    const { bartender } = setupDb();
    const sessionId = seedSession(bartender.businessId, 5);
    const caller = makeCaller(bartender as any);

    const res = await caller.scan.validate.query({
      sessionId,
      deviceType: "bar",
    });
    expect(res.valid).toBe(true);
    expect(res.remainingBirras).toBe(5);
    expect(res.allowedActions).toContain("subtract");
  });

  it("validate normalizes a /s/<id> URL payload", async () => {
    const { bartender } = setupDb();
    const sessionId = seedSession(bartender.businessId, 3);
    const caller = makeCaller(bartender as any);

    const res = await caller.scan.validate.query({
      sessionId: `https://tubirra.ve/s/${sessionId}`,
      deviceType: "bar",
    });
    expect(res.valid).toBe(true);
    expect(res.sessionId).toBe(sessionId);
  });

  it("validate rejects an unknown session", async () => {
    const { bartender } = setupDb();
    const caller = makeCaller(bartender as any);

    const res = await caller.scan.validate.query({
      sessionId: "BIR-DOESNOTEXIST",
      deviceType: "bar",
    });
    expect(res.valid).toBe(false);
  });

  it("validate rejects a session from another business", async () => {
    const { bartender, business2 } = setupDb();
    // Session belongs to business 1, scanner is business 2.
    const sessionId = seedSession(business2.businessId, 5);
    const caller = makeCaller(bartender as any);

    const res = await caller.scan.validate.query({
      sessionId,
      deviceType: "bar",
    });
    expect(res.valid).toBe(false);
    expect(res.error).toMatch(/no pertenece/i);
  });

  it("validate rejects a garbage payload", async () => {
    const { bartender } = setupDb();
    const caller = makeCaller(bartender as any);

    const res = await caller.scan.validate.query({
      sessionId: "totally-not-a-session-id",
      deviceType: "bar",
    });
    expect(res.valid).toBe(false);
  });

  it("validate rejects a closed session", async () => {
    const { bartender } = setupDb();
    const sessionId = seedSession(bartender.businessId, 1);
    // Drain the session to close it.
    await makeCaller(bartender as any).sessions.dispatch.mutate({
      sessionId,
      quantity: 1,
    });

    const caller = makeCaller(bartender as any);
    const res = await caller.scan.validate.query({
      sessionId,
      deviceType: "bar",
    });
    expect(res.valid).toBe(false);
    expect(res.error).toMatch(/active|cerrada|closed|cancel/i);
  });
});
