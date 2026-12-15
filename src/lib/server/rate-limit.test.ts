import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  it("allows requests up to the limit and then blocks", () => {
    const limit = createRateLimiter();
    const now = 1_000_000;
    expect(limit("user-a", 2, 10_000, now).ok).toBe(true);
    expect(limit("user-a", 2, 10_000, now + 1).ok).toBe(true);
    const blocked = limit("user-a", 2, 10_000, now + 2);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it("keeps keys independent and opens the window again after it expires", () => {
    const limit = createRateLimiter();
    const now = 5_000_000;
    expect(limit("user-a", 1, 1_000, now).ok).toBe(true);
    expect(limit("user-a", 1, 1_000, now).ok).toBe(false);
    expect(limit("user-b", 1, 1_000, now).ok).toBe(true);
    expect(limit("user-a", 1, 1_000, now + 1_001).ok).toBe(true);
  });
});
