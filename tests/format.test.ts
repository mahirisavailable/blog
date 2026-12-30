import { describe, expect, it } from "vitest";
import { estimateReadingTime, headingId, slugify } from "@/lib/utils/format";

describe("Formatting utilities", () => {
  it("slugifies English titles cleanly", () => {
    expect(slugify("Pigeonhole Principle (Part 1)!")).toBe(
      "pigeonhole-principle-part-1"
    );
  });

  it("preserves Bengali Unicode characters in unique heading IDs", () => {
    const seen = new Map<string, number>();
    const first = headingId("ভূমিকা ও মূল ধারণা", seen);
    const second = headingId("ভূমিকা ও মূল ধারণা", seen);
    expect(first).toBe("ভূমিকা-ও-মূল-ধারণা");
    expect(second).toBe("ভূমিকা-ও-মূল-ধারণা-2");
  });

  it("estimates reading time including display equations", () => {
    const sample = "word ".repeat(200) + '<div class="math-display"></div>'.repeat(5);
    expect(estimateReadingTime(sample)).toBeGreaterThanOrEqual(2);
  });
});
