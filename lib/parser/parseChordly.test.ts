import { describe, expect, it } from "vitest";
import { parseSongChordly, preprocessPipeBars } from "@/lib/parser/parseChordly";

describe("preprocessPipeBars", () => {
  it("converts pipe chord row to spaced chords", () => {
    const raw = `[Intro]
|Am    G|C    |F  |
Hello
`;
    const out = preprocessPipeBars(raw);
    expect(out).toContain("Am    G");
    expect(out).toContain("C");
    expect(out).toContain("F");
    expect(out).not.toMatch(/^\|.*\|$/m);
  });
});

describe("parseSongChordly", () => {
  it("parses inline [Chord] in lyric line", () => {
    const raw = `[Verse]
There's a [Am]place where mercy [G]reigns
`;
    const p = parseSongChordly(raw);
    const v = p.sections.find((s) => s.label === "Verse");
    expect(v?.lines.length).toBeGreaterThanOrEqual(1);
    const line =
      v?.lines.find((l) => l.chords.some((c) => c.chord === "Am")) ?? v!.lines[0]!;
    expect(line.lyric.replace(/\s+/g, " ").trim()).toBe(
      "There's a place where mercy reigns",
    );
    expect(line.chords.map((c) => c.chord).sort()).toEqual(["Am", "G"].sort());
    expect(line.chords.find((c) => c.chord === "Am")?.charIndex).toBe(
      "There's a ".length,
    );
  });

  it("parses doc example 1 style after pipe preprocess", () => {
    const raw = `[Intro]
|Am    G|C    |F  |F  |

[Verse 1]
              Am           G     C                F
There's a place, where mercy reigns and never dies
`;
    const p = parseSongChordly(raw);
    expect(p.sections.length).toBeGreaterThanOrEqual(1);
    const intro = p.sections.find((s) => s.label === "Intro");
    expect(intro).toBeDefined();
  });
});
