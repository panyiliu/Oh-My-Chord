import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";

export const runtime = "nodejs";

type ChordCollectionShape = {
  positions: Array<string>;
  fingerings?: Array<Array<string>>;
};

type ChordCollectionJson = Record<string, ChordCollectionShape[]>;

const CHORD_COLLECTION_PATH =
  "D:/Coding/mychord - 副本 - 副本/chord-collection-master/chords.complete.json";

let cache: { loadedAt: number; data: ChordCollectionJson } | null = null;

async function loadChordCollection(): Promise<ChordCollectionJson> {
  if (cache) return cache.data;
  const raw = await fs.readFile(CHORD_COLLECTION_PATH, "utf-8");
  const data = JSON.parse(raw) as ChordCollectionJson;
  cache = { loadedAt: Date.now(), data };
  return data;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const name = (url.searchParams.get("name") ?? "").trim();
    const data = await loadChordCollection();
    if (!name) {
      // For initial integration: allow fetching the whole library (1.2MB).
      return NextResponse.json({ ok: true, data });
    }
    return NextResponse.json({ ok: true, name, shapes: data[name] ?? [] });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        message: e instanceof Error ? e.message : "Chord collection load failed",
      },
      { status: 500 },
    );
  }
}

