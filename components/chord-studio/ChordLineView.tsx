"use client";

/**
 * ChordLineView v3：单层内联 token 流（lyricLineToFlowTokens），浏览器负责换行；
 * 和弦用 position:relative + top（em）抬到歌词上方，与歌词同一 wrap 上下文。
 */

import type { CSSProperties } from "react";
import { useMemo } from "react";
import {
  getChordRecognitionRuntime,
  isChordToken,
} from "@/lib/parser/chordRecognitionConfig";
import { lyricLineToFlowTokens, type FlowToken } from "@/lib/lyricLineFlowTokens";
import {
  defaultStyleConfig,
  type LyricLine,
  type StyleConfig,
} from "@/lib/types";

type Props = {
  line: LyricLine;
  style: StyleConfig;
  emBased?: boolean;
};

const ZWSP = "\u200b";

function residualNonChordTokens(chordSourceLine: string): string {
  const rt = getChordRecognitionRuntime();
  const parts: string[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(chordSourceLine)) !== null) {
    if (!isChordToken(m[0], rt)) parts.push(m[0]);
  }
  return parts.join(" ");
}

function flowTokenKey(i: number, t: FlowToken): string {
  if (t.type === "chord") return `c-${i}-${t.value}`;
  return `t-${i}-${t.value.length}`;
}

/** 与 lyricLineHeight 联动的和弦上移量（em），避免压到上一行 */
function chordLiftEm(lineHeight: number): number {
  const lh = Math.max(1, lineHeight);
  return Math.min(1.25, 0.62 + (lh - 1) * 0.35);
}

export function ChordLineView({ line, style, emBased }: Props) {
  const st = { ...defaultStyleConfig(), ...style };
  const lx = Math.max(1, st.lyricFontSize);
  const chordEm = (st.chordFontSize / lx).toFixed(4);
  const chords = line.chords ?? [];
  const lyric = line.lyric ?? "";
  const lyricsStringPlain = lyric.replaceAll(ZWSP, "");
  const chordOnly = chords.length > 0 && lyric.trim() === "";
  const residual =
    line.chordSourceLine != null && line.chordSourceLine.trim() !== ""
      ? residualNonChordTokens(line.chordSourceLine)
      : "";
  const hasChords = chords.length > 0;
  const lyricFontForLine = hasChords ? "var(--font-mono)" : st.lyricFontFamily;

  const lineBoxStyle: CSSProperties = {
    fontFamily: lyricFontForLine,
    fontSize: emBased ? "1em" : st.lyricFontSize,
    color: st.lyricColor,
    lineHeight: st.lyricLineHeight,
    fontWeight: st.lyricBold ? 600 : 400,
  };

  const chordTokenStyle: CSSProperties = {
    fontFamily: st.chordFontFamily,
    fontSize: emBased ? `${chordEm}em` : st.chordFontSize,
    color: st.chordColor,
    fontWeight: st.chordBold ? 600 : 400,
    textShadow: st.chordShadow
      ? "0 1px 0 rgba(0,0,0,0.12)"
      : undefined,
    position: "relative",
    top: "calc(-1 * var(--chord-lift-em, 0.85) * 1em)",
    verticalAlign: "baseline",
  };

  const tokens = useMemo(() => lyricLineToFlowTokens(line), [line]);
  const lift = chordLiftEm(st.lyricLineHeight);

  const lineRailStyle: CSSProperties = {
    ...lineBoxStyle,
    ["--chord-lift-em" as string]: String(lift),
    /** 为抬升和弦预留垂直空间，减少与上一行重叠 */
    minHeight: `calc(${st.lyricLineHeight}em + 0.38em)`,
  };

  const showResidual = residual.length > 0;

  if (hasChords) {
    return (
      <div
        className="chord-line chord-line--flow chord-score-line min-w-0 max-w-full break-inside-avoid"
        style={lineRailStyle}
      >
        {tokens.map((t, i) =>
          t.type === "chord" ? (
            <span
              key={flowTokenKey(i, t)}
              className="chord-token chord-score-chord-token"
              style={chordTokenStyle}
            >
              {t.value}
            </span>
          ) : (
            <span
              key={flowTokenKey(i, t)}
              className="lyric-token chord-score-lyric-token"
            >
              {t.value}
            </span>
          ),
        )}
        {showResidual ? (
          <div
            className="chord-line-residual mt-0.5 whitespace-pre-wrap text-[var(--muted)]"
            style={{
              ...lineBoxStyle,
              fontSize: emBased
                ? "0.92em"
                : `calc(${st.lyricFontSize}px * 0.92)`,
            }}
          >
            {residual}
          </div>
        ) : null}
      </div>
    );
  }

  const lyricStyle: CSSProperties = {
    ...lineBoxStyle,
    fontFamily: st.lyricFontFamily,
  };

  return (
    <div className="chord-line chord-line--plain chord-score-line min-w-0 max-w-full break-inside-avoid pb-1">
      {showResidual ? (
        <div
          className="chord-line-residual mt-0.5 whitespace-pre-wrap text-[var(--muted)]"
          style={{
            ...lyricStyle,
            fontSize: emBased
              ? "0.92em"
              : `calc(${st.lyricFontSize}px * 0.92)`,
          }}
        >
          {residual}
        </div>
      ) : null}
      {!(chordOnly && lyricsStringPlain.trim() === "") ? (
        <div className="lyric-plain m-0 whitespace-pre-wrap" style={lyricStyle}>
          {lyricsStringPlain}
        </div>
      ) : null}
    </div>
  );
}
