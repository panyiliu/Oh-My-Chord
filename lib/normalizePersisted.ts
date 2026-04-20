import { newId } from "@/lib/id";
import { padLyricToChordExtent } from "@/lib/lyricChordLayout";
import { serializeSongToRaw } from "@/lib/serializeSongToRaw";
import {
  defaultStyleConfig,
  type ChordPlacement,
  type LyricLine,
  type Playlist,
  type Section,
  type Song,
  type StyleConfig,
} from "@/lib/types";

function clampColumns(n: number): 1 | 2 | 3 {
  if (n === 2 || n === 3) return n;
  return 1;
}

function normalizeStyle(raw: unknown): StyleConfig {
  const base = defaultStyleConfig();
  if (!raw || typeof raw !== "object") return base;
  const s = raw as Record<string, unknown>;
  return {
    columns: clampColumns(
      typeof s.columns === "number" ? s.columns : Number(s.columns) || 1,
    ),
    sectionFontFamily:
      typeof s.sectionFontFamily === "string"
        ? s.sectionFontFamily
        : base.sectionFontFamily,
    sectionFontSize:
      typeof s.sectionFontSize === "number" &&
      Number.isFinite(s.sectionFontSize)
        ? s.sectionFontSize
        : base.sectionFontSize,
    sectionColor:
      typeof s.sectionColor === "string" ? s.sectionColor : base.sectionColor,
    sectionBold:
      typeof s.sectionBold === "boolean" ? s.sectionBold : base.sectionBold,
    chordFontFamily:
      typeof s.chordFontFamily === "string"
        ? s.chordFontFamily
        : base.chordFontFamily,
    chordFontSize:
      typeof s.chordFontSize === "number" && Number.isFinite(s.chordFontSize)
        ? s.chordFontSize
        : base.chordFontSize,
    chordColor:
      typeof s.chordColor === "string" ? s.chordColor : base.chordColor,
    chordBold: Boolean(s.chordBold),
    chordShadow: Boolean(s.chordShadow),
    lyricFontFamily:
      typeof s.lyricFontFamily === "string"
        ? s.lyricFontFamily
        : base.lyricFontFamily,
    lyricFontSize:
      typeof s.lyricFontSize === "number" && Number.isFinite(s.lyricFontSize)
        ? s.lyricFontSize
        : base.lyricFontSize,
    lyricColor:
      typeof s.lyricColor === "string" ? s.lyricColor : base.lyricColor,
    lyricBold: typeof s.lyricBold === "boolean" ? s.lyricBold : base.lyricBold,
    lyricLineHeight:
      typeof s.lyricLineHeight === "number" &&
      Number.isFinite(s.lyricLineHeight)
        ? s.lyricLineHeight
        : base.lyricLineHeight,
  };
}

function normalizeLine(raw: unknown): LyricLine {
  if (!raw || typeof raw !== "object") {
    return { lyric: "", chords: [] };
  }
  const r = raw as Record<string, unknown>;
  const lyric = typeof r.lyric === "string" ? r.lyric : "";
  const chordSourceLine =
    typeof r.chordSourceLine === "string" ? r.chordSourceLine : undefined;
  const chordsRaw = Array.isArray(r.chords) ? r.chords : [];
  const chords = chordsRaw
    .map((c) => {
      if (!c || typeof c !== "object") return null;
      const x = c as Record<string, unknown>;
      const chord = typeof x.chord === "string" ? x.chord : "";
      const charIndex =
        typeof x.charIndex === "number" && Number.isFinite(x.charIndex)
          ? Math.max(0, Math.floor(x.charIndex))
          : 0;
      if (!chord) return null;
      return { chord, charIndex };
    })
    .filter((x): x is ChordPlacement => x !== null);
  return padLyricToChordExtent({
    lyric,
    chords,
    ...(chordSourceLine !== undefined ? { chordSourceLine } : {}),
  });
}

function normalizeSection(raw: unknown): Section | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" && r.id ? r.id : newId();
  const label = typeof r.label === "string" ? r.label : "段落";
  const linesRaw = Array.isArray(r.lines) ? r.lines : [];
  let lines = linesRaw.map(normalizeLine);
  if (lines.length === 0) {
    lines = [{ lyric: " ", chords: [] }];
  }
  return { id, label, lines };
}

export function normalizeSong(raw: unknown): Song | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" && r.id ? r.id : newId();
  const sectionsRaw = Array.isArray(r.sections) ? r.sections : [];
  let sections = sectionsRaw
    .map(normalizeSection)
    .filter((x): x is Section => x !== null);
  if (sections.length === 0) {
    sections = [
      {
        id: newId(),
        label: "主歌",
        lines: [{ lyric: " ", chords: [] }],
      },
    ];
  }
  const seenSectionIds = new Set<string>();
  for (const sec of sections) {
    if (seenSectionIds.has(sec.id)) {
      sec.id = newId();
    }
    seenSectionIds.add(sec.id);
  }
  const title = typeof r.title === "string" ? r.title : "未命名";
  const artist = typeof r.artist === "string" ? r.artist : "";
  const folderId =
    typeof r.folderId === "string" && r.folderId.trim() !== ""
      ? r.folderId
      : null;
  const filePath =
    typeof r.filePath === "string" && r.filePath.trim() !== ""
      ? r.filePath
      : undefined;
  const key = typeof r.key === "string" ? r.key : undefined;
  const style = normalizeStyle(r.style);
  const transposeOffset =
    typeof r.transposeOffset === "number" && Number.isFinite(r.transposeOffset)
      ? r.transposeOffset
      : 0;
  const updatedAt =
    typeof r.updatedAt === "number" && Number.isFinite(r.updatedAt)
      ? r.updatedAt
      : Date.now();
  const createdAt =
    typeof r.createdAt === "number" && Number.isFinite(r.createdAt)
      ? r.createdAt
      : updatedAt;
  const favorite = r.favorite === true;
  const capo =
    typeof r.capo === "number" && Number.isFinite(r.capo) ? Math.floor(r.capo) : undefined;
  const speed = typeof r.speed === "string" ? r.speed : undefined;
  const transposeMeta =
    typeof r.transposeMeta === "string" ? r.transposeMeta : undefined;

  const base = {
    id,
    title,
    artist,
    folderId,
    ...(filePath ? { filePath } : {}),
    key,
    sections,
    style,
    transposeOffset,
    updatedAt,
    favorite,
    createdAt,
    capo,
    speed,
    transposeMeta,
  };
  const rawText =
    typeof r.rawText === "string" && r.rawText.length > 0
      ? r.rawText
      : serializeSongToRaw(base);
  return { ...base, rawText };
}

export function normalizePlaylist(raw: unknown): Playlist | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" && r.id ? r.id : newId();
  const name = typeof r.name === "string" ? r.name : "歌单";
  const songIdsRaw = Array.isArray(r.songIds) ? r.songIds : [];
  const songIds = songIdsRaw.filter((x): x is string => typeof x === "string");
  return { id, name, songIds };
}

export function normalizePersistShape(raw: unknown): {
  songs: Song[];
  playlists: Playlist[];
} {
  const obj =
    raw && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : { songs: [], playlists: [] };
  const songsRaw = Array.isArray(obj.songs) ? obj.songs : [];
  const playlistsRaw = Array.isArray(obj.playlists) ? obj.playlists : [];
  const songs = songsRaw
    .map(normalizeSong)
    .filter((x): x is Song => x !== null);
  const playlists = playlistsRaw
    .map(normalizePlaylist)
    .filter((x): x is Playlist => x !== null);
  return { songs, playlists };
}
