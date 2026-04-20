import { describe, expect, it } from "vitest";
import {
  buildChordTokenRegExp,
  createDefaultChordRecognitionRuntime,
  isChordToken,
  looksLikeChordLine,
  mergeChordSuffixParts,
  normalizeGermanHChordToken,
  validateChordRecognitionInput,
  type ChordRecognitionRuntime,
} from "@/lib/parser/chordRecognitionConfig";

describe("buildChordTokenRegExp", () => {
  it("returns null for invalid suffix", () => {
    expect(buildChordTokenRegExp("(")).toBeNull();
    expect(buildChordTokenRegExp("")).toBeNull();
  });

  it("accepts default-style suffix", () => {
    const re = buildChordTokenRegExp(String.raw`m|maj7|\([^)]+\)`);
    expect(re).not.toBeNull();
    expect(re!.test("Cm")).toBe(true);
    expect(re!.test("Cmaj7")).toBe(true);
    expect(re!.test("C(add9)")).toBe(true);
  });
});

describe("mergeChordSuffixParts", () => {
  it("keeps builtin order then appends user-only branches", () => {
    const builtin = "a|b|m";
    const user = "m|x|a";
    expect(mergeChordSuffixParts(user, builtin)).toBe("a|b|m|x");
  });
});

describe("normalizeGermanHChordToken", () => {
  it("maps H root and slash bass to B for Tonal", () => {
    expect(normalizeGermanHChordToken("Hm7")).toBe("Bm7");
    expect(normalizeGermanHChordToken("Hmaj7/E")).toBe("Bmaj7/E");
    expect(normalizeGermanHChordToken("Am")).toBe("Am");
  });
});

describe("createDefaultChordRecognitionRuntime", () => {
  const rt = createDefaultChordRecognitionRuntime();

  it("recognizes instrumental-style row tokens", () => {
    for (const tok of [
      "Em7",
      "D(add4)",
      "Asus",
      "A",
      "C(add9)",
    ]) {
      expect(isChordToken(tok, rt), tok).toBe(true);
    }
  });

  it("recognizes extended jazz-style tokens (long suffix order)", () => {
    for (const tok of ["Bb7sus4", "Cmaj7#11", "Dm7b5", "Hm7", "Hmaj7"]) {
      expect(isChordToken(tok, rt), tok).toBe(true);
    }
  });

  it("looksLikeChordLine respects ratio", () => {
    expect(looksLikeChordLine("Em7 D(add4) Asus A", rt)).toBe(true);
  });
});

describe("isChordToken Tonal fallback", () => {
  const emptyRegexRt: ChordRecognitionRuntime = {
    ...createDefaultChordRecognitionRuntime(),
    chordTokenRe: /^$/,
    useTonalFallback: true,
  };

  it("accepts chord names when regex misses and Tonal parses", () => {
    expect(isChordToken("Cmaj7", emptyRegexRt)).toBe(true);
  });

  it("rejects lyric-like tokens (Tonal empty or no intervals)", () => {
    expect(isChordToken("As", emptyRegexRt)).toBe(false);
    expect(isChordToken("At", emptyRegexRt)).toBe(false);
  });

  it("skips Tonal when disabled", () => {
    const off: ChordRecognitionRuntime = {
      ...emptyRegexRt,
      useTonalFallback: false,
    };
    expect(isChordToken("Cmaj7", off)).toBe(false);
  });
});

describe("validateChordRecognitionInput", () => {
  it("rejects bad suffix", () => {
    const r = validateChordRecognitionInput({
      chordSuffixPart: "(",
      chordLineRatio: 0.6,
      parenAnnotationPattern: "^\\([^)]*\\)\\s*$",
    });
    expect(r.ok).toBe(false);
  });

  it("accepts valid triple", () => {
    const r = validateChordRecognitionInput({
      chordSuffixPart: "m|7",
      chordLineRatio: 0.5,
      parenAnnotationPattern: "^\\([^)]*\\)\\s*$",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.saved.chordLineRatio).toBe(0.5);
      expect(r.saved.useTonalFallback).toBe(true);
    }
  });

  it("persists useTonalFallback false", () => {
    const r = validateChordRecognitionInput({
      chordSuffixPart: "m|7",
      chordLineRatio: 0.6,
      parenAnnotationPattern: "^\\([^)]*\\)\\s*$",
      useTonalFallback: false,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.saved.useTonalFallback).toBe(false);
    }
  });
});
