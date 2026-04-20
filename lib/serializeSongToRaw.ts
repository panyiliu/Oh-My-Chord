import type { LyricLine, Song } from "@/lib/types";

function chordLineFromLine(line: LyricLine): string {
  if (!line.chords.length) return "";
  const sorted = [...line.chords].sort((a, b) => a.charIndex - b.charIndex);
  const parts: string[] = [];
  let col = 0;
  for (const c of sorted) {
    if (c.charIndex > col) parts.push(" ".repeat(c.charIndex - col));
    parts.push(c.chord);
    col = c.charIndex + c.chord.length;
  }
  return parts.join("").trimEnd() || " ";
}

/**
 * 从结构化歌曲生成可编辑的原始文本（用于迁移与默认 rawText）。
 * `song.rawText` 仅用于满足类型；序列化不读取该字段。
 */
export function serializeSongToRaw(song: Omit<Song, "rawText"> & { rawText?: string }): string {
  const lines: string[] = [];
  if (song.title) lines.push(`Title: ${song.title}`);
  if (song.artist) lines.push(`Artist: ${song.artist}`);
  if (song.key) lines.push(`Key: ${song.key}`);
  if (typeof song.capo === "number") lines.push(`Capo: ${song.capo}`);
  if (song.speed) lines.push(`Speed: ${song.speed}`);
  if (song.transposeMeta) lines.push(`Transpose: ${song.transposeMeta}`);
  lines.push("");
  for (const sec of song.sections) {
    if (sec.label.trim() !== "") {
      lines.push(`[${sec.label}]`);
    }
    for (const ln of sec.lines) {
      const cl = chordLineFromLine(ln);
      if (cl) lines.push(cl);
      if (ln.lyric.trim() || !cl) lines.push(ln.lyric);
    }
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

/** 空稿；无默认段落头 */
export const EMPTY_SONG_RAW = "";