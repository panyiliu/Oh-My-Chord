import { describe, expect, it } from "vitest";
import {
  buildPrintViewHref,
  buildPrintViewHrefShort,
  parsePrintSnapshotParam,
  resolvePrintSnapshotPayload,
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
      showChordDiagrams: true,
    });

    const url = new URL(href, "https://example.com");
    expect(url.pathname).toBe("/print/song-123");
    expect(url.searchParams.get("paper")).toBe("a4");
    expect(url.searchParams.get("font_size")).toBe("2");
    expect(url.searchParams.get("two_col")).toBe("1");
    expect(url.searchParams.get("col_gap")).toBe("2.5");
    expect(url.searchParams.get("show_meta")).toBe("0");
    expect(url.searchParams.get("show_chords")).toBe("1");
    expect(url.searchParams.get("snapshot_key")).toBeNull();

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

  it("resolves legacy snapshot from search params", () => {
    const sp = new URLSearchParams();
    sp.set("snapshot", JSON.stringify({ title: "Legacy", rawText: "C" }));
    expect(resolvePrintSnapshotPayload(sp)).toEqual({
      title: "Legacy",
      rawText: "C",
    });
  });

  it("uses snapshot_key when browser storage is available", () => {
    const bag = new Map<string, string>();
    const localStorageMock: Storage = {
      get length() {
        return bag.size;
      },
      clear: () => bag.clear(),
      getItem: (k: string) => bag.get(k) ?? null,
      key: (i: number) => Array.from(bag.keys())[i] ?? null,
      removeItem: (k: string) => {
        bag.delete(k);
      },
      setItem: (k: string, v: string) => {
        bag.set(k, v);
      },
    };
    const prevWindow = (globalThis as { window?: Window }).window;
    (globalThis as { window?: Partial<Window> }).window = {
      localStorage: localStorageMock,
    } as Partial<Window>;

    try {
      const href = buildPrintViewHrefShort({
        songId: "song-123",
        snapshot: {
          title: "Keyed Song",
          rawText: "C",
        },
        paper: "a4",
        fontStep: 0,
        twoColumnMode: false,
        showMeta: true,
        showChordDiagrams: false,
      });
      const url = new URL(href, "https://example.com");
      expect(url.searchParams.get("snapshot_key")).toBeTruthy();
      expect(url.searchParams.get("snapshot")).toBeNull();
      expect(url.searchParams.get("show_chords")).toBe("0");
      expect(resolvePrintSnapshotPayload(url.searchParams)).toEqual({
        title: "Keyed Song",
        rawText: "C",
      });
    } finally {
      (globalThis as { window?: Window }).window = prevWindow;
    }
  });
});
