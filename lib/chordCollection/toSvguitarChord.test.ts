import { describe, expect, it } from "vitest";
import { chordCollectionShapeToSvguitar } from "@/lib/chordCollection/toSvguitarChord";

describe("chordCollectionShapeToSvguitar", () => {
  it("hides position label for open-style non-barre shapes above first fret (e.g. D)", () => {
    const chord = chordCollectionShapeToSvguitar(
      "D",
      {
        positions: ["x", "x", "0", "2", "3", "2"],
        fingerings: [["0", "0", "0", "1", "3", "2"]],
      },
      0,
    );
    expect(chord.position).toBe(1);
    expect(chord.barres ?? []).toHaveLength(0);
    expect(chord.fingers).toEqual([
      [6, "x"],
      [5, "x"],
      [4, 0],
      [3, 2],
      [2, 3],
      [1, 2],
    ]);
  });

  it("keeps real position for barre-based high-position shapes", () => {
    const chord = chordCollectionShapeToSvguitar(
      "Bm",
      {
        positions: ["x", "2", "4", "4", "3", "2"],
        fingerings: [["0", "1", "3", "4", "2", "1"]],
      },
      0,
    );
    expect(chord.position).toBe(2);
    expect((chord.barres ?? []).length).toBeGreaterThan(0);
  });
});
