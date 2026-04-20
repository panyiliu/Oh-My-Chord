import { describe, expect, it } from "vitest";
import { paginateRows } from "@/lib/layout/rowPaginator";
import type { RowModel } from "@/lib/layout/rowModelTypes";

function row(partial: Partial<RowModel> & Pick<RowModel, "rowKind">): RowModel {
  return {
    kind: "row",
    heightPx: 10,
    chordTokens: [],
    lyricTokens: [],
    ...partial,
  };
}

describe("paginateRows (row-stream)", () => {
  it("drops sectionLeading empty rows at column start, but keeps documentLeading", () => {
    const rows: RowModel[] = [
      row({ rowKind: "empty", spacingSource: "documentLeading" }),
      row({ rowKind: "empty", spacingSource: "documentLeading" }),
      // Fill left column exactly to the limit after doc-leading empties (limit 40).
      row({ rowKind: "cmdaeChord", heightPx: 20 }),
      // At fresh column start (right), sectionLeading should be dropped.
      row({ rowKind: "empty", spacingSource: "sectionLeading" }),
      row({ rowKind: "sectionTitle", title: "[Chorus]" }),
    ];
    const pages = paginateRows({ rows, mode: "double", pageHeight: 40 });
    expect(pages).toHaveLength(1);
    const leftKinds = pages[0]!.left.map((u) => u.unit.kind);
    const rightKinds = pages[0]!.right.map((u) => u.unit.kind);
    // documentLeading empties remain
    expect(leftKinds[0]).toBe("emptyLine");
    expect(leftKinds[1]).toBe("emptyLine");
    // sectionLeading at fresh column start should be removed (on right column)
    expect(rightKinds[0]).toBe("sectionTitle");
  });

  it("enforces sectionTitle binding with next row (does not leave title as last row in a column when avoidable)", () => {
    const rows: RowModel[] = [
      row({ rowKind: "cmdaeChord", heightPx: 25 }),
      row({ rowKind: "sectionTitle", title: "[Verse 1]", heightPx: 10 }),
      row({ rowKind: "cmdaeChord", heightPx: 10 }),
      row({ rowKind: "cmdaeChord", heightPx: 10 }),
    ];
    // limit 30: if title placed after first row (25), it would fit alone but not with next (10).
    const pages = paginateRows({ rows, mode: "double", pageHeight: 30 });
    expect(pages).toHaveLength(1);
    const leftKinds = pages[0]!.left.map((u) => u.unit.kind);
    const rightKinds = pages[0]!.right.map((u) => u.unit.kind);
    // Title should have been moved to next column with at least one following row.
    expect(leftKinds[leftKinds.length - 1]).not.toBe("sectionTitle");
    expect(rightKinds[0]).toBe("sectionTitle");
  });

  it("fills right column before creating a new page when rows remain", () => {
    const rows: RowModel[] = Array.from({ length: 10 }).map(() => row({ rowKind: "cmdaeChord", heightPx: 10 }));
    const pages = paginateRows({ rows, mode: "double", pageHeight: 30 });
    // 30 height per column => 3 rows per column, so 6 per page, 10 rows => 2 pages.
    expect(pages).toHaveLength(2);
    expect(pages[0]!.right.length).toBeGreaterThan(0);
  });

  it("utilization guard: avoids empty right column on a non-final page", () => {
    const rows: RowModel[] = Array.from({ length: 7 }).map(() => row({ rowKind: "cmdaeChord", heightPx: 10 }));
    const pages = paginateRows({ rows, mode: "double", pageHeight: 30 });
    // 30 height per column -> 3 rows per column -> 6 per page -> 7 rows => 2 pages.
    // First page must not have empty right column.
    expect(pages).toHaveLength(2);
    expect(pages[0]!.right.length).toBeGreaterThan(0);
  });
});

