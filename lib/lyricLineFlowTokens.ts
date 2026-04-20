import type { LyricLine } from "@/lib/types";

export type FlowToken =
  | { type: "chord"; value: string }
  | { type: "text"; value: string };

/**
 * 将 `LyricLine`（lyric + charIndex 和弦）转为内联流式 token，供 UG 式 `pre-wrap` 渲染。
 * `charIndex` 为 UTF-16 码元下标，与解析器一致。
 */
export function lyricLineToFlowTokens(line: LyricLine): FlowToken[] {
  const lyric = line.lyric ?? "";
  const raw = line.chords ?? [];
  if (!raw.length) {
    return lyric.length ? [{ type: "text", value: lyric }] : [];
  }

  const chords = [...raw].sort((a, b) => {
    if (a.charIndex !== b.charIndex) return a.charIndex - b.charIndex;
    return a.chord.localeCompare(b.chord);
  });

  const tokens: FlowToken[] = [];
  let lyricPos = 0;

  for (const c of chords) {
    const idx = Math.min(Math.max(0, c.charIndex), lyric.length);
    if (idx > lyricPos) {
      tokens.push({ type: "text", value: lyric.slice(lyricPos, idx) });
    }
    tokens.push({ type: "chord", value: c.chord });
    lyricPos = idx;
  }

  if (lyricPos < lyric.length) {
    tokens.push({ type: "text", value: lyric.slice(lyricPos) });
  }

  return mergeAdjacentTextTokens(tokens);
}

function mergeAdjacentTextTokens(tokens: FlowToken[]): FlowToken[] {
  const out: FlowToken[] = [];
  for (const t of tokens) {
    if (t.type === "text" && t.value === "") continue;
    const prev = out[out.length - 1];
    if (t.type === "text" && prev?.type === "text") {
      prev.value += t.value;
    } else {
      out.push(t.type === "text" ? { ...t } : t);
    }
  }
  return out;
}
