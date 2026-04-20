import { describe, expect, it } from "vitest";
import { mergeSectionsPreserveOrder } from "@/lib/parser/mergeParsedSections";
import type { Section } from "@/lib/types";

describe("mergeSectionsPreserveOrder", () => {
  it("keeps order and ids while updating lines from parsed", () => {
    const current: Section[] = [
      { id: "id-b", label: "B", lines: [{ lyric: "old b", chords: [] }] },
      { id: "id-a", label: "A", lines: [{ lyric: "old a", chords: [] }] },
    ];
    const parsed: Section[] = [
      { id: "p1", label: "A", lines: [{ lyric: "new a", chords: [] }] },
      { id: "p2", label: "B", lines: [{ lyric: "new b", chords: [] }] },
    ];
    const out = mergeSectionsPreserveOrder(current, parsed);
    expect(out.map((s) => s.id)).toEqual(["id-b", "id-a"]);
    expect(out[0].lines[0].lyric).toBe("new b");
    expect(out[1].lines[0].lyric).toBe("new a");
  });

  it("appends parsed-only sections at end", () => {
    const current: Section[] = [
      { id: "id1", label: "Only", lines: [{ lyric: "x", chords: [] }] },
    ];
    const parsed: Section[] = [
      { id: "p1", label: "Only", lines: [{ lyric: "y", chords: [] }] },
      { id: "p2", label: "Extra", lines: [{ lyric: "z", chords: [] }] },
    ];
    const out = mergeSectionsPreserveOrder(current, parsed);
    expect(out).toHaveLength(2);
    expect(out[0].id).toBe("id1");
    expect(out[0].lines[0].lyric).toBe("y");
    expect(out[1].label).toBe("Extra");
    expect(out[1].lines[0].lyric).toBe("z");
  });
});
