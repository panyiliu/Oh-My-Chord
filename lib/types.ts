export type ChordPlacement = {
  chord: string;
  /**
   * 相对歌词行起始的 UTF-16 列（解析器与等宽展示语义一致；`padLyricToChordExtent` 可补空格）。
   * 用于派生流式 token（`lyricLineToFlowTokens`）与 raw 序列化，不再用于绝对定位排版。
   */
  charIndex: number;
};

export type LyricLine = {
  lyric: string;
  chords: ChordPlacement[];
  /**
   * 解析时的和弦行原文；用于预览里展示未识别为和弦的 token（不再整行隐藏）。
   */
  chordSourceLine?: string;
};

export type Section = {
  id: string;
  label: string;
  lines: LyricLine[];
};

export type StyleConfig = {
  columns: 1 | 2 | 3;
  /** 编辑器左侧原始稿是否跟随预览的字体家族与字号 */
  syncRawPreviewTypography: boolean;
  /** 段落标签，如 [Chorus] / [Verse] */
  sectionFontFamily: string;
  sectionFontSize: number;
  sectionColor: string;
  sectionBold: boolean;
  chordFontFamily: string;
  chordFontSize: number;
  chordColor: string;
  chordBold: boolean;
  chordShadow: boolean;
  /** 无和弦行用此字体；有和弦行在 ChordLineView 中固定 `var(--font-mono)` 以利 charIndex 与流式 token 对齐 */
  lyricFontFamily: string;
  lyricFontSize: number;
  lyricColor: string;
  lyricBold: boolean;
  lyricLineHeight: number;
};

const UG_SANS_STACK =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const defaultStyleConfig = (): StyleConfig => ({
  columns: 1,
  syncRawPreviewTypography: false,
  // Mono lock (UG paired-lines): keep chord/lyric/section under one width model.
  sectionFontFamily: "var(--font-mono)",
  sectionFontSize: 14,
  sectionColor: "#374151",
  sectionBold: true,
  chordFontFamily: "var(--font-mono)",
  chordFontSize: 13,
  chordColor: "#2563eb",
  chordBold: true,
  chordShadow: false,
  lyricFontFamily: "var(--font-mono)",
  lyricFontSize: 15,
  lyricColor: "#1f2937",
  lyricBold: false,
  lyricLineHeight: 1.45,
});

export type Song = {
  id: string;
  title: string;
  artist: string;
  /** 可空：不属于任何文件夹（悬空） */
  folderId?: string | null;
  /** 对应的物理文件路径（服务器维护） */
  filePath?: string;
  key?: string;
  /** 编辑器左侧原始稿；Parse 前可单独编辑 */
  rawText: string;
  favorite?: boolean;
  createdAt: number;
  capo?: number;
  speed?: string;
  /** 文本元数据中的移调说明，如 Tr. +5 */
  transposeMeta?: string;
  sections: Section[];
  style: StyleConfig;
  transposeOffset: number;
  updatedAt: number;
};

export type Playlist = {
  id: string;
  name: string;
  songIds?: string[];
};

export type ParsedSongMeta = {
  title: string;
  artist: string;
  key?: string;
  capo?: number;
  speed?: string;
  transposeMeta?: string;
  sections: Section[];
};

export type UgTemplateConfig = {
  titleArtistPattern: string;
  keyPattern: string;
  capoPattern: string;
  startBoundaryPattern: string;
  stopBoundaryPattern: string;
  uiNoisePattern: string;
};

export type UgTemplateMeta = {
  title?: string;
  artist?: string;
  key?: string;
  capo?: number;
};
