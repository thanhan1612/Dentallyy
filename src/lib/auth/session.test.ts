import { describe, expect, it } from "vitest";
import { safeNextPath } from "./session";

describe("safeNextPath", () => {
  it("keeps in-app paths", () => {
    expect(safeNextPath("/patients")).toBe("/patients");
    expect(safeNextPath("/appointments/abc")).toBe("/appointments/abc");
  });

  it("falls back to the dashboard for missing or external targets", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath("")).toBe("/");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil")).toBe("/");
    expect(safeNextPath("/login")).toBe("/");
    expect(safeNextPath("/login?next=/")).toBe("/");
    expect(safeNextPath("/api/openai")).toBe("/");
  });
});
