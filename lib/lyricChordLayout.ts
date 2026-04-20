import type { LyricLine } from "@/lib/types";

/**
 * `charIndex` 表示和弦相对**歌词行**起始的列（`ch` 单位，与歌词字体一致）。
 * 和弦行往往比歌词更长；若把列号截断到歌词长度，多个和弦会叠在同一列。
 * 在歌词末尾补空格，使存储宽度至少覆盖最后一个和弦的右缘（与 charIndex 派生 token 一致）。
 */
export function padLyricToChordExtent(line: LyricLine): LyricLine {
  const { lyric, chords } = line;
  if (!chords.length) return line;
  const maxEnd = chords.reduce(
    (acc, c) => Math.max(acc, c.charIndex + Math.max(1, c.chord.length)),
    0,
  );
  const need = Math.max(lyric.length, maxEnd);
  if (lyric.length >= need) return line;
  return {
    ...line,
    lyric: lyric + " ".repeat(need - lyric.length),
    chords,
  };
}
