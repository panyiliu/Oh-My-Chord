import { describe, expect, it } from "vitest";
import {
  buildPrintViewHref,
  parsePrintSnapshotParam,
} from "@/lib/printViewSnapshot";

describe("printViewSnapshot", () => {
  it("builds a stable /print href with the expected query contract", () => {
    const href = buildPrintViewHref({
      songId: "song-123",
      snapshot: {
        id: "song-123",
        title: "Test Song",
        artist: "Artist",
        rawText: "[Verse]\nC\nhello",
        style: { lyricFontSize: 18 },
      },
      paper: "a4",
      fontStep: 2,
      twoColumnMode: true,
      twoColumnGapEm: 2.5,
      showMeta: false,
    });

    const url = new URL(href, "https://example.com");
    expect(url.pathname).toBe("/print/song-123");
    expect(url.searchParams.get("paper")).toBe("a4");
    expect(url.searchParams.get("font_size")).toBe("2");
    expect(url.searchParams.get("two_col")).toBe("1");
    expect(url.searchParams.get("col_gap")).toBe("2.5");
    expect(url.searchParams.get("show_meta")).toBe("0");

    const parsedSnapshot = parsePrintSnapshotParam(url.searchParams.get("snapshot"));
    expect(parsedSnapshot).toEqual({
      id: "song-123",
      title: "Test Song",
      artist: "Artist",
      rawText: "[Verse]\nC\nhello",
      style: { lyricFontSize: 18 },
    });
  });

  it("rejects malformed snapshot payloads", () => {
    expect(parsePrintSnapshotParam(null)).toBeNull();
    expect(parsePrintSnapshotParam("{")).toBeNull();
    expect(parsePrintSnapshotParam(JSON.stringify({ title: "", rawText: "x" }))).toBeNull();
    expect(parsePrintSnapshotParam(JSON.stringify({ title: "Ok", rawText: 1 }))).toBeNull();
  });
});
