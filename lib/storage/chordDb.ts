import { get } from "idb-keyval";
import { normalizePersistShape } from "@/lib/normalizePersisted";
import type { Playlist, Song } from "@/lib/types";

export type PersistShape = {
  songs: Song[];
  playlists: Playlist[];
};

const LEGACY_K_SONGS = "chordstudio:songs";
const LEGACY_K_PLAYLISTS = "chordstudio:playlists";

async function loadLegacyIndexedDb(): Promise<PersistShape> {
  try {
    const songs = await get(LEGACY_K_SONGS);
    const playlists = await get(LEGACY_K_PLAYLISTS);
    return normalizePersistShape({ songs, playlists });
  } catch {
    return { songs: [], playlists: [] };
  }
}

export async function loadDb(): Promise<PersistShape> {
  try {
    const resp = await fetch("/api/db", {
      method: "GET",
      cache: "no-store",
    });
    if (!resp.ok) {
      throw new Error(`loadDb failed: HTTP ${resp.status}`);
    }
    const data = normalizePersistShape((await resp.json()) as PersistShape);
    if (data.songs.length > 0 || data.playlists.length > 0) {
      return data;
    }

    const legacy = await loadLegacyIndexedDb();
    if (legacy.songs.length > 0 || legacy.playlists.length > 0) return legacy;
    return data;
  } catch {
    // 服务端数据库不可用时，退回旧 IndexedDB，避免用户“空库”。
    return loadLegacyIndexedDb();
  }
}

export async function saveDb(data: PersistShape): Promise<void> {
  void data;
  throw new Error("saveDb is deprecated. Use operation APIs under /api/scores and /api/folders.");
}
