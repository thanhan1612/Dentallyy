import { describe, expect, it } from "vitest";
import { countedDocuments } from "./counted-documents";

describe("countedDocuments", () => {
  it("keeps the document count separate from the highest code", () => {
    const page = countedDocuments([{ patient_code: "P150" }], 40, 150);
    expect(page.total).toBe(40);
    expect(page.highestCode).toBe(150);
    expect(page.data).toHaveLength(1);
  });

  it("does not treat a missing code as the list length", () => {
    const page = countedDocuments([], 0, Number.NaN);
    expect(page.total).toBe(0);
    expect(page.highestCode).toBe(0);
  });
});
