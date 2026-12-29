import { describe, it, expect } from "vitest";
import { parseSessionId } from "./session-id";

describe("parseSessionId", () => {
  it("parses a bare id", () => {
    expect(parseSessionId("BIR-ABC12345")).toBe("BIR-ABC12345");
  });

  it("parses a BIR-TEST- id", () => {
    expect(parseSessionId("BIR-TEST-XYZ999")).toBe("BIR-TEST-XYZ999");
  });

  it("parses a /s/<id> URL", () => {
    expect(parseSessionId("https://tubirra.ve/s/BIR-ABC12345")).toBe(
      "BIR-ABC12345"
    );
  });

  it("ignores extra path/query after the id", () => {
    expect(parseSessionId("https://tubirra.ve/s/BIR-ABC12345?x=1")).toBe(
      "BIR-ABC12345"
    );
  });

  it("returns null for empty input", () => {
    expect(parseSessionId("")).toBeNull();
    expect(parseSessionId("   ")).toBeNull();
  });

  it("returns null for a payload without a valid id", () => {
    expect(parseSessionId("hello world")).toBeNull();
    expect(parseSessionId("https://tubirra.ve/other/path")).toBeNull();
  });
});
