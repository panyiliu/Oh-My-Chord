"use client";

import { create } from "zustand";
import { newId } from "@/lib/id";
import { normalizePersistShape } from "@/lib/normalizePersisted";
import { parseSongChordly } from "@/lib/parser/parseChordly";
import { type PersistShape } from "@/lib/storage/chordDb";
import { EMPTY_SONG_RAW } from "@/lib/serializeSongToRaw";
import { transposeSong } from "@/lib/transpose/transposeSong";
import { defaultStyleConfig, type Playlist, type Song } from "@/lib/types";

function postJson(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function patchJson(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export type SortKey = "title" | "updatedAt" | "createdAt" | "folder";
export type SortDir = "asc" | "desc";
export type BrowseMode = "library" | "favorites";
export type ListPreset = "modified" | "created" | "favorites" | "date";

export type StudioPersistUi = {
  status: "idle" | "pending" | "saved" | "error";
  at?: number;
  message?: string;
};

type StudioState = {
  loaded: boolean;
  /** 本地曲库写入磁盘状态（供编辑页提示） */
  persistUi: StudioPersistUi;
  songs: Song[];
  playlists: Playlist[];
  sortKey: SortKey;
  sortDir: SortDir;
  /** 主区筛选 chips 当前项 */
  listPreset: ListPreset;
  search: string;
  selectedPlaylistId: string | "all";
  browseMode: BrowseMode;
  importOpen: boolean;
  importDraft: string;
  editingSongId: string | null;
  settingsOpen: boolean;
  hydrate: (data: PersistShape) => void;
  setSort: (key: SortKey) => void;
  setListPreset: (p: ListPreset) => void;
  setSearch: (q: string) => void;
  setSelectedPlaylist: (id: string | "all") => void;
  setBrowseMode: (m: BrowseMode) => void;
  setImportOpen: (v: boolean) => void;
  setImportDraft: (t: string) => void;
  setSettingsOpen: (v: boolean) => void;
  addSongFromPaste: () => Song | null;
  newEmptySong: () => Song;
  upsertSong: (song: Song) => void;
  deleteSong: (id: string) => void;
  addPlaylist: (name: string) => void;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  moveScoreToFolder: (songId: string, folderId: string | null) => void;
  /** @deprecated use moveScoreToFolder */
  toggleSongInPlaylist: (playlistId: string, songId: string) => void;
  toggleFavorite: (songId: string) => void;
  renameSong: (songId: string, title: string) => void;
  duplicateSong: (songId: string) => void;
  copySongToFolder: (songId: string, folderId: string) => void;
  openEditor: (songId: string) => void;
  closeEditor: () => void;
  applyTranspose: (songId: string, delta: number) => void;
  replaceAll: (data: PersistShape) => void;
  setPersistUi: (ui: StudioPersistUi) => void;
};

function folderNameFor(song: Song, playlists: Playlist[]): string {
  const id = song.folderId;
  if (!id) return "";
  const pl = playlists.find((p) => p.id === id);
  return pl?.name ?? "";
}

function sortSongs(
  songs: Song[],
  key: SortKey,
  dir: SortDir,
  playlists: Playlist[],
): Song[] {
  const m = dir === "asc" ? 1 : -1;
  return [...songs].sort((a, b) => {
    if (key === "updatedAt")
      return (a.updatedAt - b.updatedAt) * m;
    if (key === "createdAt")
      return ((a.createdAt ?? a.updatedAt) - (b.createdAt ?? b.updatedAt)) * m;
    if (key === "folder") {
      const af = folderNameFor(a, playlists).toLowerCase();
      const bf = folderNameFor(b, playlists).toLowerCase();
      if (af === "" && bf !== "") return 1;
      if (bf === "" && af !== "") return -1;
      if (af < bf) return -1 * m;
      if (af > bf) return 1 * m;
      // secondary: title
      const at = String(a.title ?? "").toLowerCase();
      const bt = String(b.title ?? "").toLowerCase();
      if (at < bt) return -1 * m;
      if (at > bt) return 1 * m;
      return 0;
    }
    const av = String(a[key] ?? "").toLowerCase();
    const bv = String(b[key] ?? "").toLowerCase();
    if (av < bv) return -1 * m;
    if (av > bv) return 1 * m;
    return 0;
  });
}

function areSongsEquivalent(a: Song, b: Song): boolean {
  return (
    a.id === b.id &&
    a.title === b.title &&
    a.artist === b.artist &&
    a.folderId === b.folderId &&
    a.key === b.key &&
    a.capo === b.capo &&
    a.speed === b.speed &&
    a.transposeMeta === b.transposeMeta &&
    a.rawText === b.rawText &&
    a.favorite === b.favorite &&
    a.transposeOffset === b.transposeOffset &&
    JSON.stringify(a.style) === JSON.stringify(b.style) &&
    JSON.stringify(a.sections) === JSON.stringify(b.sections)
  );
}

function isSongContentEmpty(song: Song): boolean {
  // "空歌"语义：未粘贴任何谱面文本（rawText 为空），且没有解析出的段落结构。
  // 仅用于避免用户“新歌但什么都没填就回主页”时被落盘/保留。
  return song.rawText.trim() === "" && song.sections.length === 0;
}

export const useStudioStore = create<StudioState>((set, get) => ({
  loaded: false,
  songs: [],
  playlists: [],
  sortKey: "updatedAt",
  sortDir: "desc",
  listPreset: "modified",
  search: "",
  selectedPlaylistId: "all",
  browseMode: "library",
  importOpen: false,
  importDraft: "",
  editingSongId: null,
  settingsOpen: false,
  persistUi: { status: "idle" },

  setPersistUi: (ui) => set({ persistUi: ui }),

  hydrate: (data) => {
    const { songs, playlists } = normalizePersistShape(data);
    set({
      loaded: true,
      songs: songs.map((song) => ({
        ...song,
        folderId:
          typeof song.folderId === "string" && song.folderId.trim() !== ""
            ? song.folderId
            : null,
      })),
      playlists: playlists.length
        ? playlists
        : [{ id: newId(), name: "默认文件夹", songIds: [] }],
    });
  },

  setSort: (key) =>
    set((s) => {
      if (s.sortKey !== key) return { sortKey: key, sortDir: "asc" };
      return { sortDir: s.sortDir === "asc" ? "desc" : "asc" };
    }),

  setListPreset: (p) => {
    if (p === "modified") {
      set({ listPreset: p, sortKey: "updatedAt", sortDir: "desc" });
    } else if (p === "created") {
      set({ listPreset: p, sortKey: "createdAt", sortDir: "desc" });
    } else if (p === "date") {
      set({ listPreset: p, sortKey: "updatedAt", sortDir: "asc" });
    } else if (p === "favorites") {
      set({ listPreset: p, sortKey: "updatedAt", sortDir: "desc" });
    }
  },

  setSearch: (q) => set({ search: q }),
  setSelectedPlaylist: (id) => set({ selectedPlaylistId: id, browseMode: "library" }),
  setBrowseMode: (m) =>
    set((s) => ({
      browseMode: m,
      selectedPlaylistId: m === "favorites" ? "all" : s.selectedPlaylistId,
    })),
  setImportOpen: (v) => set({ importOpen: v }),
  setImportDraft: (t) => set({ importDraft: t }),
  setSettingsOpen: (v) => set({ settingsOpen: v }),

  addSongFromPaste: () => {
    const raw = get().importDraft;
    if (!raw.trim()) return null;
    const parsed = parseSongChordly(raw, undefined, {
      implicitSongHeader: false,
    });
    const now = Date.now();
    const song: Song = {
      id: newId(),
      title: parsed.title,
      artist: parsed.artist,
      folderId: null,
      key: parsed.key,
      capo: parsed.capo,
      speed: parsed.speed,
      transposeMeta: parsed.transposeMeta,
      rawText: raw,
      sections: parsed.sections,
      style: defaultStyleConfig(),
      transposeOffset: 0,
      createdAt: now,
      updatedAt: now,
      favorite: false,
    };
    set((s) => ({
      songs: [song, ...s.songs],
      importOpen: false,
      importDraft: "",
      editingSongId: song.id,
      persistUi: { status: "idle" },
    }));
    markSongDirty(song.id);
    return song;
  },

  newEmptySong: () => {
    const now = Date.now();
    const song: Song = {
      id: newId(),
      title: "未命名",
      artist: "",
      folderId: null,
      key: undefined,
      rawText: EMPTY_SONG_RAW,
      sections: [],
      style: defaultStyleConfig(),
      transposeOffset: 0,
      createdAt: now,
      updatedAt: now,
      favorite: false,
    };
    set((s) => ({
      songs: [song, ...s.songs],
      editingSongId: song.id,
      persistUi: { status: "idle" },
    }));
    markSongDirty(song.id);
    return song;
  },

  upsertSong: (song) => {
    set((s) => {
      const idx = s.songs.findIndex((x) => x.id === song.id);
      const prev = idx >= 0 ? s.songs[idx] : null;
      const nextBase = { ...(prev ?? song), ...song };
      const next: Song = { ...nextBase, updatedAt: Date.now() };

      if (prev && areSongsEquivalent(prev, next)) return s;

      markSongDirty(next.id);
      if (idx === -1) return { songs: [next, ...s.songs] };
      const songs = [...s.songs];
      songs[idx] = next;
      return { songs };
    });
  },

  deleteSong: (id) =>
    set((s) => {
      void fetch(`/api/scores/${id}`, { method: "DELETE" }).catch(() => {});
      dirtySongIds.delete(id);
      return {
        songs: s.songs.filter((x) => x.id !== id),
        editingSongId: s.editingSongId === id ? null : s.editingSongId,
      };
    }),

  addPlaylist: (name) =>
    set((s) => {
      const folder = { id: newId(), name, songIds: [] };
      void postJson("/api/folders", { id: folder.id, name: folder.name }).catch(() => {});
      return { playlists: [...s.playlists, folder] };
    }),

  renamePlaylist: (id, name) =>
    set((s) => {
      const nextName = name.trim();
      if (!nextName) return {};
      void patchJson(`/api/folders/${id}`, { name: nextName }).catch(() => {});
      return {
        playlists: s.playlists.map((p) => (p.id === id ? { ...p, name: nextName } : p)),
      };
    }),

  deletePlaylist: (id) =>
    set((s) => {
      void fetch(`/api/folders/${id}`, { method: "DELETE" }).catch(() => {});
      return {
        playlists: s.playlists.filter((p) => p.id !== id),
        songs: s.songs.map((song) =>
          song.folderId === id ? { ...song, folderId: null } : song,
        ),
        selectedPlaylistId:
          s.selectedPlaylistId === id ? "all" : s.selectedPlaylistId,
      };
    }),

  moveScoreToFolder: (songId, folderId) => {
    markSongDirty(songId);
    set((s) => {
      const target = s.songs.find((song) => song.id === songId);
      if (!target) return {};
      const nextFolderId = folderId;
      void postJson(`/api/scores/${songId}/move`, { folderId: nextFolderId }).catch(() => {});
      return {
        songs: s.songs.map((song) =>
          song.id === songId ? { ...song, folderId: nextFolderId } : song,
        ),
      };
    });
  },
  toggleSongInPlaylist: (playlistId, songId) =>
    get().moveScoreToFolder(
      songId,
      !playlistId
        ? null
        : get().songs.find((song) => song.id === songId)?.folderId === playlistId
          ? null
          : playlistId,
    ),

  toggleFavorite: (songId) => {
    markSongDirty(songId);
    set((s) => ({
      songs: s.songs.map((x) =>
        x.id === songId ? { ...x, favorite: !x.favorite } : x,
      ),
    }));
  },

  renameSong: (songId, title) => {
    markSongDirty(songId);
    set((s) => ({
      songs: s.songs.map((x) =>
        x.id === songId ? { ...x, title: title.trim() || x.title } : x,
      ),
    }));
  },

  duplicateSong: (songId) => {
    const src = get().songs.find((x) => x.id === songId);
    if (!src) return;
    const now = Date.now();
    const copy: Song = {
      ...JSON.parse(JSON.stringify(src)) as Song,
      id: newId(),
      title: `${src.title} 副本`,
      folderId: null,
      createdAt: now,
      updatedAt: now,
    };
    void postJson("/api/scores", copy).catch(() => {});
    set((s) => ({ songs: [copy, ...s.songs] }));
    markSongDirty(copy.id);
  },

  copySongToFolder: (songId, folderId) => {
    const src = get().songs.find((x) => x.id === songId);
    if (!src) return;
    void postJson(`/api/scores/${songId}/copy`, { folderId }).catch(() => {});
    const now = Date.now();
    const copy: Song = {
      ...JSON.parse(JSON.stringify(src)) as Song,
      id: newId(),
      title: `${src.title} 副本`,
      folderId,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ songs: [copy, ...s.songs] }));
    markSongDirty(copy.id);
  },

  openEditor: (songId) =>
    set({ editingSongId: songId, persistUi: { status: "idle" } }),
  closeEditor: () => {
    const editingId = get().editingSongId;
    if (editingId) {
      const song = get().songs.find((x) => x.id === editingId);
      if (song && isSongContentEmpty(song)) {
        // 空歌关闭时直接删除，避免落盘后出现在主页列表。
        void fetch(`/api/scores/${editingId}`, { method: "DELETE" }).catch(() => {});
        dirtySongIds.delete(editingId);
        set((s) => ({
          songs: s.songs.filter((x) => x.id !== editingId),
          editingSongId: null,
        }));
        return;
      }
    }
    set({ editingSongId: null });
  },

  applyTranspose: (songId, delta) => {
    const song = get().songs.find((x) => x.id === songId);
    if (!song) return;
    const t = song.transposeOffset;
    const findFirstChord = (s: Song): string => {
      for (const sec of s.sections) {
        for (const ln of sec.lines) {
          for (const c of ln.chords) {
            if (typeof c.chord === "string" && c.chord.trim() !== "") return c.chord;
          }
        }
      }
      return "";
    };
    const beforeChordSample = findFirstChord(song);

    const atZero = transposeSong(song, -t);
    const next = transposeSong(atZero, t + delta);
    const afterChordSample = findFirstChord(next);

    // #region agent log
    fetch("http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Session-Id": "9ee376",
      },
      body: JSON.stringify({
        sessionId: "9ee376",
        runId: `movebug_${Date.now()}`,
        hypothesisId: "H3",
        location: "useStudioStore.ts:applyTranspose:computeSamples",
        message: "applyTranspose called; sample sections/chords before->after",
        data: {
          songId,
          delta,
          transposeOffsetBefore: t,
          transposeOffsetAfter: t + delta,
          beforeChordSample,
          afterChordSample,
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion

    get().upsertSong(next);
  },

  replaceAll: (data) => {
    const { songs, playlists } = normalizePersistShape(data);
    dirtySongIds.clear();
    set({
      loaded: true,
      songs: songs.map((song) => ({
        ...song,
        folderId:
          typeof song.folderId === "string" && song.folderId.trim() !== ""
            ? song.folderId
            : null,
      })),
      playlists: playlists.length
        ? playlists
        : [{ id: newId(), name: "默认文件夹", songIds: [] }],
    });
  },
}));

export function selectFilteredSongs(s: StudioState): Song[] {
  let list = [...s.songs];

  if (s.browseMode === "favorites") {
    list = list.filter((x) => x.favorite);
  } else {
    if (s.listPreset === "favorites") {
      list = list.filter((x) => x.favorite);
    }
    if (s.selectedPlaylistId !== "all") {
      list = list.filter((song) => song.folderId === s.selectedPlaylistId);
    }
  }

  const q = s.search.trim().toLowerCase();
  if (q) {
    list = list.filter((song) => {
      const t = (song.title ?? "").toLowerCase();
      const a = (song.artist ?? "").toLowerCase();
      const raw = (song.rawText ?? "").toLowerCase();
      return (
        t.includes(q) ||
        a.includes(q) ||
        raw.includes(q)
      );
    });
  }

  return sortSongs(list, s.sortKey, s.sortDir, s.playlists);
}

let persistInFlight: Promise<void> | null = null;
let persistQueued = false;
const dirtySongIds = new Set<string>();

function markSongDirty(songId: string) {
  if (songId) dirtySongIds.add(songId);
}

function takeDirtySongIdsSnapshot(): string[] {
  return Array.from(dirtySongIds);
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = [];
  const queue = [...items];
  const n = Math.max(1, Math.floor(limit));
  const runners = Array.from({ length: n }).map(async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (item === undefined) return;
      out.push(await worker(item));
    }
  });
  await Promise.all(runners);
  return out;
}

async function persistSnapshotOnce(): Promise<void> {
  const st = useStudioStore.getState();
  const ids = takeDirtySongIdsSnapshot();
  if (ids.length === 0) return;
  const songsById = new Map(st.songs.map((song) => [song.id, song] as const));

  // Only persist dirty songs; keep concurrency small to avoid SQLite/Prisma timeouts.
  const responses = await mapLimit(
    ids,
    3,
    async (id) => {
      const song = songsById.get(id);
      if (!song) {
        dirtySongIds.delete(id);
        return { id, ok: true, status: 200 } as const;
      }
      if (isSongContentEmpty(song)) {
        // 空歌不落盘：否则用户“新歌但不填内容就回主页”会产生一条空记录。
        dirtySongIds.delete(id);
        return { id, ok: true, status: 200 } as const;
      }
      const r = await fetch(`/api/scores/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(song),
      });
      if (r.ok) dirtySongIds.delete(id);
      return { id, ok: r.ok, status: r.status } as const;
    },
  );
  const failed = responses.filter((r) => !r.ok).map((r) => ({ status: r.status, songId: r.id }));
  if (failed.length > 0) {
    throw new Error(`Persist failed for ${failed.length} songs`);
  }
}

export async function persistFromStore(): Promise<void> {
  const { setPersistUi } = useStudioStore.getState();
  if (dirtySongIds.size === 0) return;
  setPersistUi({ status: "pending" });
  if (persistInFlight) {
    persistQueued = true;
    return persistInFlight;
  }
  try {
    persistInFlight = persistSnapshotOnce();
    await persistInFlight;
    while (persistQueued) {
      persistQueued = false;
      if (dirtySongIds.size === 0) break;
      persistInFlight = persistSnapshotOnce();
      await persistInFlight;
    }
    useStudioStore.getState().setPersistUi({ status: "saved", at: Date.now() });
  } catch (e) {
    const message = e instanceof Error ? e.message : "保存失败";
    useStudioStore
      .getState()
      .setPersistUi({ status: "error", message, at: Date.now() });
    throw e;
  } finally {
    persistInFlight = null;
  }
}
