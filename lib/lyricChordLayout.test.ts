import { describe, expect, it } from "vitest";
import { padLyricToChordExtent } from "@/lib/lyricChordLayout";
import { pairChordLyric } from "@/lib/parser/ugParser";

describe("padLyricToChordExtent", () => {
  it("extends lyric when chords extend past visible text", () => {
    const out = padLyricToChordExtent({
      lyric: "But Your Name",
      chords: [
        { chord: "G/B", charIndex: 6 },
        { chord: "G5", charIndex: 28 },
      ],
    });
    expect(out.lyric.length).toBeGreaterThan("But Your Name".length);
    expect(out.lyric.startsWith("But Your Name")).toBe(true);
  });
});

describe("pairChordLyric wide chord row", () => {
  it("keeps distinct charIndex when lyric is shorter than chord indent", () => {
    const line = pairChordLyric(
      "      G/B C(add9)  D/F#  G5  ",
      "But Your Name",
    );
    expect(line.lyric.startsWith("But Your Name")).toBe(true);
    const idx = line.chords.map((c) => c.charIndex);
    expect(new Set(idx).size).toBe(idx.length);
    for (let i = 1; i < idx.length; i++) {
      expect(idx[i]).toBeGreaterThan(idx[i - 1]!);
    }
  });
});
