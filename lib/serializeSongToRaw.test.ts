import { describe, expect, it } from "vitest";
import { serializeSongToRaw } from "@/lib/serializeSongToRaw";
import { defaultStyleConfig, type Song } from "@/lib/types";

function minimalSong(overrides: Partial<Song>): Song {
  const now = Date.now();
  return {
    id: "t",
    title: "",
    artist: "",
    rawText: "",
    sections: [],
    style: defaultStyleConfig(),
    transposeOffset: 0,
    updatedAt: now,
    createdAt: now,
    ...overrides,
  };
}

describe("serializeSongToRaw", () => {
  it("does not emit a [] line for untagged sections", () => {
    const song = minimalSong({
      sections: [
        {
          id: "a",
          label: "",
          lines: [{ lyric: "Hello", chords: [] }],
        },
      ],
    });
    const raw = serializeSongToRaw(song);
    expect(raw).not.toMatch(/\[\s*\]/);
    expect(raw).toContain("Hello");
  });

  it("still emits [Label] when label is non-empty", () => {
    const song = minimalSong({
      sections: [
        {
          id: "a",
          label: "Verse",
          lines: [{ lyric: "Line", chords: [] }],
        },
      ],
    });
    expect(serializeSongToRaw(song)).toContain("[Verse]");
  });
});
