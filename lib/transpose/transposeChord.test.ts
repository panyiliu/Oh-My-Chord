import { describe, expect, it } from "vitest";
import {
  normalizeAsciiAccidentals,
  normalizeKeyStringForTranspose,
} from "@/lib/transpose/normalizeChordRoot";
import { transposeChord } from "@/lib/transpose/transposeChord";
import { transposeSong } from "@/lib/transpose/transposeSong";
import { defaultStyleConfig } from "@/lib/types";

describe("normalizeAsciiAccidentals", () => {
  it("maps unicode accidentals in token", () => {
    expect(normalizeAsciiAccidentals("D♯m7")).toBe("D#m7");
    expect(normalizeAsciiAccidentals("D＃m")).toBe("D#m");
    expect(normalizeAsciiAccidentals("E♭maj7")).toBe("Ebmaj7");
  });

  it("leaves plain ascii unchanged", () => {
    expect(normalizeAsciiAccidentals("Am7")).toBe("Am7");
    expect(normalizeAsciiAccidentals("Bb")).toBe("Bb");
  });
});

describe("normalizeKeyStringForTranspose", () => {
  it("normalizes first token only", () => {
    expect(normalizeKeyStringForTranspose("D♯ major")).toBe("D# major");
  });
});

describe("transposeChord", () => {
  it("matches ascii and unicode sharp roots equivalently", () => {
    expect(transposeChord("D#m7", 1)).toBe(transposeChord("D♯m7", 1));
    expect(transposeChord("D♯m7", 1)).toBe("Em7");
  });

  it("uses stable spelling after many steps", () => {
    let c = "Am";
    for (let i = 0; i < 12; i++) c = transposeChord(c, 1);
    expect(c).toBe("Am");
    c = "Am";
    for (let i = 0; i < 24; i++) c = transposeChord(c, -1);
    expect(c).toBe("Am");
  });

  it("preserves qualities that start with b (e.g. b5)", () => {
    expect(transposeChord("F#b5", 1)).toBe("Gb5");
  });

  it("transposes slash chords", () => {
    expect(transposeChord("D♯/F♯", 1)).toBe("E/G");
    expect(transposeChord("C/E", 2)).toBe("D/F#");
  });
});

describe("transposeSong", () => {
  it("updates key when root uses unicode sharp", () => {
    const song = {
      id: "1",
      title: "T",
      artist: "",
      rawText: "",
      sections: [],
      style: defaultStyleConfig(),
      transposeOffset: 0,
      createdAt: 0,
      updatedAt: 0,
      key: "D♯",
    };
    const out = transposeSong(song, 1);
    expect(out.key).toBe("E");
  });

  it("preserves key suffix after first token", () => {
    const song = {
      id: "1",
      title: "T",
      artist: "",
      rawText: "",
      sections: [],
      style: defaultStyleConfig(),
      transposeOffset: 0,
      createdAt: 0,
      updatedAt: 0,
      key: "D major",
    };
    expect(transposeSong(song, 2).key).toBe("E major");
  });
});
