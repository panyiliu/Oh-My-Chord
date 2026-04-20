import { describe, expect, it } from "vitest";
import {
  addBlankLineBeforeSection,
  deleteRawSectionBlockAt,
  duplicateRawSectionBlockAt,
  EMPTY_UNTAGGED_BLOCK_BODY,
  joinSectionBlocksToRaw,
  removeBlankLineBeforeSection,
  reorderRawSectionBlocksForDrag,
  reorderSectionBlocksInRaw,
  splitRawIntoSectionBlocks,
} from "@/lib/parser/rawSectionBlocks";

describe("splitRawIntoSectionBlocks / joinSectionBlocksToRaw", () => {
  it("round-trips two sections", () => {
    const raw = `[Intro]
Am G
Hello

[Chorus]
C F
La
`;
    const blocks = splitRawIntoSectionBlocks(raw);
    expect(blocks.map((b) => b.label)).toEqual(["Intro", "Chorus"]);
    expect(joinSectionBlocksToRaw(blocks)).toContain("[Intro]");
    expect(joinSectionBlocksToRaw(blocks)).toContain("[Chorus]");
  });

  it("keeps preamble before first header as label empty", () => {
    const raw = `Title: X

[Verse]
Am
`;
    const blocks = splitRawIntoSectionBlocks(raw);
    expect(blocks[0]?.label).toBe("");
    expect(blocks[0]?.body).toContain("Title:");
    expect(blocks[1]?.label).toBe("Verse");
  });

  it("reorderSectionBlocksInRaw moves first block to end", () => {
    const raw = "[A]\n1\n\n[B]\n2\n\n[C]\n3";
    const out = reorderSectionBlocksInRaw(raw, 0, 2);
    expect(out).not.toBeNull();
    const again = splitRawIntoSectionBlocks(out!);
    expect(again.map((b) => b.label)).toEqual(["B", "C", "A"]);
  });

  it("join keeps empty untagged block with ZWSP placeholder", () => {
    const blocks = [
      { label: "", body: "" },
      { label: "Verse", body: "Am" },
    ];
    const raw = joinSectionBlocksToRaw(blocks);
    expect(raw).toContain(EMPTY_UNTAGGED_BLOCK_BODY);
    const again = splitRawIntoSectionBlocks(raw);
    expect(again).toHaveLength(2);
    expect(again[0]?.label).toBe("");
    expect(again[1]?.label).toBe("Verse");
  });

  it("duplicateRawSectionBlockAt inserts clone below index", () => {
    const raw = "[A]\nline1\n\n[B]\nline2";
    const out = duplicateRawSectionBlockAt(raw, 0);
    expect(out).not.toBeNull();
    const blocks = splitRawIntoSectionBlocks(out!);
    expect(blocks).toHaveLength(3);
    expect(blocks.map((b) => b.label)).toEqual(["A", "A", "B"]);
    expect(blocks[1]?.body).toBe(blocks[0]?.body);
    expect(out).toMatch(/\n\n/);
  });

  it("duplicateRawSectionBlockAt returns null when index out of range", () => {
    expect(duplicateRawSectionBlockAt("[A]\nx", 2)).toBeNull();
    expect(duplicateRawSectionBlockAt("[A]\nx", -1)).toBeNull();
  });

  it("deleteRawSectionBlockAt removes middle block", () => {
    const raw = "[A]\na\n\n[B]\nb\n\n[C]\nc";
    const out = deleteRawSectionBlockAt(raw, 1);
    expect(out).not.toBeNull();
    const blocks = splitRawIntoSectionBlocks(out!);
    expect(blocks.map((b) => b.label)).toEqual(["A", "C"]);
  });

  it("deleteRawSectionBlockAt last remaining block yields empty string", () => {
    expect(deleteRawSectionBlockAt("[Only]\nx", 0)).toBe("");
  });

  it("deleteRawSectionBlockAt with preamble leaves preamble-only raw", () => {
    const raw = "Title: T\n\n[Verse]\nAm";
    const out = deleteRawSectionBlockAt(raw, 1);
    expect(out).not.toBeNull();
    const blocks = splitRawIntoSectionBlocks(out!);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.label).toBe("");
    expect(blocks[0]?.body).toContain("Title:");
  });

  it("reorderRawSectionBlocksForDrag keeps Title preamble and reorders last N blocks", () => {
    const raw = "Title: Hello\n\n[Verse]\nAm\n\n[Chorus]\nC\n";
    const blocks = splitRawIntoSectionBlocks(raw);
    expect(blocks.length).toBeGreaterThan(2);
    const sectionCount = 2;
    const out = reorderRawSectionBlocksForDrag(raw, sectionCount, 0, 1);
    expect(out).not.toBeNull();
    expect(out).toContain("Title:");
    const again = splitRawIntoSectionBlocks(out!);
    expect(again.map((b) => b.label)).toEqual(["", "Chorus", "Verse"]);
  });

  it("reorder keeps exact multi-blank preamble before Intro", () => {
    const raw = `Take Me Home, Country Roads
by John Denver

Capo 2


[Intro]
G  G/D  x4

[Verse 1]
line-v1

[Chorus]
line-c1

[Verse 2]
line-v2
`;
    const sectionCount = 4; // Intro, Verse1, Chorus, Verse2
    // swap Chorus <-> Verse2
    const out = reorderRawSectionBlocksForDrag(raw, sectionCount, 2, 3);
    expect(out).not.toBeNull();
    // keep two blank lines between "Capo 2" and "[Intro]"
    expect(out).toContain("Capo 2\n\n\n[Intro]");
    const blocks = splitRawIntoSectionBlocks(out!);
    expect(blocks.map((b) => b.label)).toEqual([
      "",
      "Intro",
      "Verse 1",
      "Verse 2",
      "Chorus",
    ]);
  });

  it("reorder works when sectionCount includes virtual preamble section", () => {
    const raw = `Take Me Home
by John Denver

Capo 2


[Intro]
intro

[Verse 1]
v1

[Chorus]
c1

[Verse 2]
v2
`;
    // parser-side section count may include an initial unlabeled section
    const sectionCountFromParser = 5; // unlabeled + Intro + Verse1 + Chorus + Verse2
    const out = reorderRawSectionBlocksForDrag(raw, sectionCountFromParser, 3, 4);
    expect(out).not.toBeNull();
    expect(out).toContain("Capo 2\n\n\n[Intro]");
    expect(out!.indexOf("[Verse 2]")).toBeLessThan(out!.indexOf("[Chorus]"));
  });

  it("addBlankLineBeforeSection adds one gap only for target section", () => {
    const raw = "[Intro]\nG\n[Verse]\nAm\n[Chorus]\nC";
    const out = addBlankLineBeforeSection(raw, 3, 1);
    expect(out).not.toBeNull();
    expect(out).toBe("[Intro]\nG\n\n[Verse]\nAm\n[Chorus]\nC");
  });

  it("removeBlankLineBeforeSection removes one gap only for target section", () => {
    const raw = "[Intro]\nG\n\n[Verse]\nAm\n\n[Chorus]\nC";
    const out = removeBlankLineBeforeSection(raw, 3, 2);
    expect(out).not.toBeNull();
    expect(out).toBe("[Intro]\nG\n\n[Verse]\nAm\n[Chorus]\nC");
  });

  it("add/remove gap are no-op when already desired", () => {
    const raw = "[Intro]\nG\n\n[Verse]\nAm";
    expect(addBlankLineBeforeSection(raw, 2, 1)).toBe(raw);
    expect(removeBlankLineBeforeSection("[Intro]\nG\n[Verse]\nAm", 2, 1)).toBe(
      "[Intro]\nG\n[Verse]\nAm",
    );
  });
});
