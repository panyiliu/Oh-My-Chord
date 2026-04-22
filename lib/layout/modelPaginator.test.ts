import { describe, expect, it } from "vitest";
import { paginateModel } from "@/lib/layout/modelPaginator";

describe("paginateModel", () => {
  it("paginates single mode with first-page reserve", () => {
    const pages = paginateModel(
      [
        { id: "a", measuredHeight: 20 },
        { id: "b", measuredHeight: 20 },
        { id: "c", measuredHeight: 20 },
      ],
      { mode: "single", pageHeight: 50, firstPageReservedHeight: 20 },
    );
    expect(pages).toHaveLength(2);
    expect(pages[0]?.left).toEqual(["a"]);
    expect(pages[1]?.left).toEqual(["b", "c"]);
  });

  it("fills right column before opening next page in double mode", () => {
    const pages = paginateModel(
      [
        { id: "a", measuredHeight: 10 },
        { id: "b", measuredHeight: 10 },
        { id: "c", measuredHeight: 10 },
        { id: "d", measuredHeight: 10 },
        { id: "e", measuredHeight: 10 },
        { id: "f", measuredHeight: 10 },
        { id: "g", measuredHeight: 10 },
      ],
      { mode: "double", pageHeight: 30 },
    );
    expect(pages).toHaveLength(2);
    expect(pages[0]?.left).toEqual(["a", "b", "c"]);
    expect(pages[0]?.right).toEqual(["d", "e", "f"]);
    expect(pages[1]?.left).toEqual(["g"]);
  });

  it("is deterministic for same inputs", () => {
    const blocks = [
      { id: "a", measuredHeight: 9.2 },
      { id: "b", measuredHeight: 11.7 },
      { id: "c", measuredHeight: 10.1 },
      { id: "d", measuredHeight: 8.8 },
    ];
    const cfg = { mode: "double" as const, pageHeight: 20 };
    const p1 = paginateModel(blocks, cfg);
    const p2 = paginateModel(blocks, cfg);
    expect(p1).toEqual(p2);
  });
});

