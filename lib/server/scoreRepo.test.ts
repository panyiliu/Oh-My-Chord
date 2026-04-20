import path from "node:path";
import { describe, expect, it } from "vitest";
import { scoreAbsPath } from "@/lib/server/scoreRepo";

describe("scoreRepo path safety", () => {
  it("builds paths under data/scores for valid ids", () => {
    const abs = scoreAbsPath("079036f4-c933-4417-86d3-49d2417adf13");
    const expectedBase = path.resolve(process.cwd(), "data", "scores");
    const rel = path.relative(expectedBase, abs);

    expect(rel.startsWith("..")).toBe(false);
    expect(path.isAbsolute(rel)).toBe(false);
    expect(abs.endsWith(".json")).toBe(true);
  });

  it("rejects invalid ids before touching the filesystem", () => {
    expect(() => scoreAbsPath("../escape")).toThrow("Invalid score id");
    expect(() => scoreAbsPath("bad/slash")).toThrow("Invalid score id");
    expect(() => scoreAbsPath("")).toThrow("Invalid score id");
  });
});
