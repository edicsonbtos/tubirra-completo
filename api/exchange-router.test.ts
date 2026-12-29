import { describe, it, expect, vi, afterEach } from "vitest";
import { setupDb, makeCaller } from "./test/helpers";

describe("exchange-router", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("get returns the stored rate (or default)", async () => {
    setupDb();
    const caller = makeCaller();
    const res = await caller.exchange.get.query();
    expect(Number(res.rate)).toBe(40);
  });

  it("update is admin-only", async () => {
    const { admin, cashier } = setupDb();

    const adminCaller = makeCaller(admin as any);
    const ok = await adminCaller.exchange.update.mutate({ rate: 42 });
    expect(ok.success).toBe(true);

    const cashierCaller = makeCaller(cashier as any);
    await expect(
      cashierCaller.exchange.update.mutate({ rate: 42 })
    ).rejects.toThrow(/insufficient permissions|forbidden/i);
  });

  it("update rejects a non-positive rate", async () => {
    const { admin } = setupDb();
    const caller = makeCaller(admin as any);
    await expect(
      caller.exchange.update.mutate({ rate: -3 })
    ).rejects.toThrow();
  });

  it("sync is admin-only", async () => {
    const { cashier } = setupDb();
    const cashierCaller = makeCaller(cashier as any);
    await expect(
      cashierCaller.exchange.sync.mutate()
    ).rejects.toThrow(/insufficient permissions|forbidden/i);
  });

  it("sync parses a valid BCV response and stores it", async () => {
    const { admin } = setupDb();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers(),
        json: async () => ({ price: "36.5" }),
      })
    );

    const caller = makeCaller(admin as any);
    const res = await caller.exchange.sync.mutate();
    expect(res.success).toBe(true);
    expect(Number(res.rate)).toBe(36.5);
  });

  it("sync rejects an unparseable/invalid rate", async () => {
    const { admin } = setupDb();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers(),
        json: async () => ({ unexpected: "shape" }),
      })
    );

    const caller = makeCaller(admin as any);
    await expect(caller.exchange.sync.mutate()).rejects.toThrow(
      /Error sincronizando/i
    );
  });
});
