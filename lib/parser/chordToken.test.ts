import { describe, expect, it } from "vitest";
import { isChordToken, looksLikeChordLine } from "@/lib/parser/chordToken";

describe("isChordToken", () => {
  it("accepts common worship / UG symbols", () => {
    for (const c of [
      "G",
      "G5",
      "G/B",
      "C(add9)",
      "C2",
      "Dsus",
      "Dsus4",
      "D/F#",
      "Em7",
      "Am7",
      "Cmaj7",
      "Bm7b5",
      "F#m",
      "Bb",
      "Eb",
      "D(add4)",
      "Dadd4",
      "Asus",
    ]) {
      expect(isChordToken(c), c).toBe(true);
    }
  });

  it("rejects lyric garbage glued to a chord", () => {
    expect(isChordToken("Em7asd")).toBe(false);
    expect(isChordToken("G5dsdas")).toBe(false);
  });

  it("accepts stacked parenthesis and qualities", () => {
    expect(isChordToken("Am7(add11)")).toBe(true);
    expect(isChordToken("C(add9)/E")).toBe(true);
  });
});

describe("looksLikeChordLine", () => {
  it("treats lines with C(add9) and G5 as chord rows", () => {
    const line = "   G/B     C(add9)   D       G5";
    expect(looksLikeChordLine(line)).toBe(true);
  });
});
