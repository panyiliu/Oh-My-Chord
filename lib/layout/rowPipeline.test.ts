import { describe, expect, it, vi } from "vitest";
import { semanticTokensToRows, ugUnitsToSemanticTokens } from "@/lib/layout/rowPipeline";
import type { UgUnit } from "@/lib/layout/ugTypes";

function empty(n = 1): UgUnit[] {
  return Array.from({ length: n }).map(() => ({ kind: "emptyLine" }) as UgUnit);
}

describe("ugUnitsToSemanticTokens spacing classification", () => {
  it("classifies leading empty lines as documentLeading", () => {
    const units: UgUnit[] = [
      ...empty(3),
      { kind: "sectionTitle", title: "[Chorus]" },
      { kind: "CMdAe", chordLine: [], lyricLine: [] },
    ];
    const tokens = ugUnitsToSemanticTokens(units);
    expect(tokens[0]).toEqual({ kind: "spacing", source: "documentLeading", lines: 3 });
  });

  it("classifies empty lines before a sectionTitle as sectionLeading", () => {
    const units: UgUnit[] = [
      { kind: "sectionTitle", title: "[Intro]" },
      { kind: "CMdAe", chordLine: [], lyricLine: [] },
      ...empty(2),
      { kind: "sectionTitle", title: "[Verse 1]" },
    ];
    const tokens = ugUnitsToSemanticTokens(units);
    expect(tokens.some((t) => t.kind === "spacing" && t.source === "sectionLeading" && t.lines === 2)).toBe(true);
  });

  it("classifies terminal empty lines as trailing", () => {
    const units: UgUnit[] = [{ kind: "sectionTitle", title: "[Intro]" }, ...empty(2)];
    const tokens = ugUnitsToSemanticTokens(units);
    const last = tokens[tokens.length - 1];
    expect(last).toEqual({ kind: "spacing", source: "trailing", lines: 2 });
  });
});

describe("semanticTokensToRows row box contract (phase 2)", () => {
  it("expands spacing lines into empty rows with spacingSource", () => {
    const rows = semanticTokensToRows([{ kind: "spacing", source: "documentLeading", lines: 2 }]);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.rowKind).toBe("empty");
    expect(rows[0]?.spacingSource).toBe("documentLeading");
    expect(rows[0]?.heightPx).toBeGreaterThan(0);
    expect(rows[1]?.spacingSource).toBe("documentLeading");
  });

  it("creates sectionTitle row", () => {
    const rows = semanticTokensToRows([{ kind: "sectionTitle", title: "[Chorus]" }]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ rowKind: "sectionTitle", title: "[Chorus]" });
    expect(rows[0]?.heightPx).toBeGreaterThan(0);
  });

  it("for chord-only cmdae, emits chord row only (no lyric row)", () => {
    const rows = semanticTokensToRows([
      { kind: "cmdae", chordLine: [{ type: "chord", value: "G" }], lyricLine: [] },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.rowKind).toBe("cmdaeChord");
  });

  it("for non-chord-only cmdae, emits chord+lyric rows", () => {
    const rows = semanticTokensToRows([
      {
        kind: "cmdae",
        chordLine: [{ type: "chord", value: "G" }],
        lyricLine: [{ type: "text", value: "hi" }],
      },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.rowKind).toBe("cmdaeChord");
    expect(rows[1]?.rowKind).toBe("cmdaeLyric");
  });

  it("single mode uses splitCmdae when width/measure options are provided", () => {
    const splitCmdae = vi.fn(() => [
      {
        chordTokens: [{ type: "chord" as const, value: "G" }],
        lyricTokens: [{ type: "text" as const, value: "hello" }],
      },
      {
        chordTokens: [{ type: "chord" as const, value: "D" }],
        lyricTokens: [{ type: "text" as const, value: "world" }],
      },
    ]);
    const rows = semanticTokensToRows(
      [
        {
          kind: "cmdae",
          chordLine: [{ type: "chord", value: "G     D" }],
          lyricLine: [{ type: "text", value: "hello world" }],
        },
      ],
      {
        mode: "single",
        columnWidth: 6,
        measure: (s: string) => s.length,
        splitCmdae,
      },
    );
    expect(splitCmdae).toHaveBeenCalledTimes(1);
    expect(rows.map((r) => r.rowKind)).toEqual([
      "cmdaeChord",
      "cmdaeLyric",
      "cmdaeChord",
      "cmdaeLyric",
    ]);
  });
});

