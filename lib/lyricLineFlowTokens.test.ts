import { describe, expect, it } from "vitest";
import { lyricLineToFlowTokens } from "@/lib/lyricLineFlowTokens";
import { padLyricToChordExtent } from "@/lib/lyricChordLayout";

describe("lyricLineToFlowTokens", () => {
  it("returns single text token when no chords", () => {
    expect(lyricLineToFlowTokens({ lyric: "hello", chords: [] })).toEqual([
      { type: "text", value: "hello" },
    ]);
  });

  it("returns empty array for empty line", () => {
    expect(lyricLineToFlowTokens({ lyric: "", chords: [] })).toEqual([]);
  });

  it("interleaves chord at start then lyric", () => {
    expect(
      lyricLineToFlowTokens({
        lyric: "Above all",
        chords: [{ chord: "C", charIndex: 0 }],
      }),
    ).toEqual([
      { type: "chord", value: "C" },
      { type: "text", value: "Above all" },
    ]);
  });

  it("interleaves two chords with text segments", () => {
    expect(
      lyricLineToFlowTokens({
        lyric: "aaaa bbbb",
        chords: [
          { chord: "C", charIndex: 0 },
          { chord: "G", charIndex: 5 },
        ],
      }),
    ).toEqual([
      { type: "chord", value: "C" },
      { type: "text", value: "aaaa " },
      { type: "chord", value: "G" },
      { type: "text", value: "bbbb" },
    ]);
  });

  it("sorts chords by charIndex when unsorted", () => {
    expect(
      lyricLineToFlowTokens({
        lyric: "abcd",
        chords: [
          { chord: "G", charIndex: 2 },
          { chord: "C", charIndex: 0 },
        ],
      }),
    ).toEqual([
      { type: "chord", value: "C" },
      { type: "text", value: "ab" },
      { type: "chord", value: "G" },
      { type: "text", value: "cd" },
    ]);
  });

  it("emits multiple chords at same charIndex in sort order", () => {
    expect(
      lyricLineToFlowTokens({
        lyric: "x",
        chords: [
          { chord: "Am", charIndex: 0 },
          { chord: "C", charIndex: 0 },
        ],
      }),
    ).toEqual([
      { type: "chord", value: "Am" },
      { type: "chord", value: "C" },
      { type: "text", value: "x" },
    ]);
  });

  it("clamps charIndex beyond lyric length", () => {
    expect(
      lyricLineToFlowTokens({
        lyric: "hi",
        chords: [{ chord: "D", charIndex: 99 }],
      }),
    ).toEqual([
      { type: "text", value: "hi" },
      { type: "chord", value: "D" },
    ]);
  });

  it("matches padded line from padLyricToChordExtent", () => {
    const line = padLyricToChordExtent({
      lyric: "short",
      chords: [
        { chord: "Cmaj7", charIndex: 0 },
        { chord: "G", charIndex: 20 },
      ],
    });
    const tokens = lyricLineToFlowTokens(line);
    expect(tokens[0]).toEqual({ type: "chord", value: "Cmaj7" });
    expect(tokens[tokens.length - 1]?.type).toBe("text");
    const allText = tokens
      .filter((t): t is { type: "text"; value: string } => t.type === "text")
      .map((t) => t.value)
      .join("");
    expect(allText).toBe(line.lyric);
  });

  it("chord-only spacer lyric: chords at columns with spaces", () => {
    const lyric = "   Am pos   ";
    expect(
      lyricLineToFlowTokens({
        lyric,
        chords: [{ chord: "C", charIndex: 0 }, { chord: "G", charIndex: 6 }],
      }),
    ).toEqual([
      { type: "chord", value: "C" },
      { type: "text", value: "   Am " },
      { type: "chord", value: "G" },
      { type: "text", value: "pos   " },
    ]);
  });
});
