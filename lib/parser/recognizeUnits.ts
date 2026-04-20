import type { UgToken, UgUnit } from "@/lib/layout/ugTypes";
import {
  getChordRecognitionRuntime,
  isChordToken,
  looksLikeChordLine,
} from "@/lib/parser/chordRecognitionConfig";

const CHORD_AT_START_RE =
  /^[A-G][#b]?(?:(?:maj|min|m|dim|aug|sus[24]|add[249]|m7b5|[0-9]{1,2}|b5|#5|b9|#9|b13|#13)*)?(?:\/[A-G][#b]?)?/;
const FULL_CHORD_RE =
  /^[A-G][#b]?(?:(?:maj|min|m|dim|aug|sus[24]|add[249]|m7b5|[0-9]{1,2}|b5|#5|b9|#9|b13|#13)*)?(?:\/[A-G][#b]?)?$/;

function splitGluedChords(raw: string): string[] | null {
  if (!raw || /\s/.test(raw)) return null;
  const parts: string[] = [];
  let rest = raw;
  while (rest.length > 0) {
    const m = rest.match(CHORD_AT_START_RE);
    const chord = m?.[0] ?? "";
    if (!chord) return null;
    parts.push(chord);
    rest = rest.slice(chord.length);
  }
  return parts.length > 1 ? parts : null;
}

function tokenizeLyricText(text: string): UgToken[] {
  if (!text) return [];
  const out: UgToken[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === " ") {
      let j = i + 1;
      while (j < text.length && text[j] === " ") j++;
      out.push({ type: "space", value: text.slice(i, j) });
      i = j;
      continue;
    }
    let j = i + 1;
    while (j < text.length && text[j] !== " ") j++;
    out.push({ type: "text", value: text.slice(i, j) });
    i = j;
  }
  return out;
}

function textTokenToChordTokens(text: string): UgToken[] {
  const glued = splitGluedChords(text);
  if (!glued) return [{ type: "chord", value: text }];
  const out: UgToken[] = [];
  glued.forEach((ch, idx) => {
    out.push({ type: "chord", value: ch });
    if (idx < glued.length - 1) out.push({ type: "space", value: " " });
  });
  return out;
}

function isChordLikeText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (FULL_CHORD_RE.test(trimmed)) return true;
  return splitGluedChords(trimmed) !== null;
}

function tryConvertLyricLineToChordLine(
  lyricTokens: UgToken[],
): { chordLine: UgToken[]; lyricLine: UgToken[] } | null {
  const hasChordishText = lyricTokens.some((t) => t.type === "text" && isChordLikeText(t.value));
  if (!hasChordishText) return null;
  const nonSpace = lyricTokens.filter((t) => t.type === "text");
  if (nonSpace.length === 0 || nonSpace.some((t) => !isChordLikeText(t.value))) return null;
  const chordLine: UgToken[] = [];
  const nextLyricLine: UgToken[] = [];
  for (const t of lyricTokens) {
    if (t.type === "space") {
      chordLine.push(t);
      nextLyricLine.push(t);
      continue;
    }
    const split = splitGluedChords(t.value);
    if (split) {
      split.forEach((ch, idx) => {
        chordLine.push({ type: "chord", value: ch });
        nextLyricLine.push({ type: "space", value: " ".repeat(ch.length) });
        if (idx < split.length - 1) {
          chordLine.push({ type: "space", value: " " });
          nextLyricLine.push({ type: "space", value: " " });
        }
      });
    } else {
      chordLine.push({ type: "chord", value: t.value });
      nextLyricLine.push({ type: "space", value: " ".repeat(t.value.length) });
    }
  }
  return { chordLine, lyricLine: nextLyricLine };
}

function normalizeWhitespace(input: string, tabSize = 4): string {
  const normalized = input.replace(/\u3000|\u00A0/g, " ");
  const lines = normalized.replace(/\r\n/g, "\n").split("\n");
  const expanded = lines.map((line) => {
    let col = 0;
    let out = "";
    for (const ch of line) {
      if (ch === "\t") {
        const pad = tabSize - (col % tabSize || 0);
        out += " ".repeat(pad);
        col += pad;
      } else {
        out += ch;
        col += 1;
      }
    }
    return out;
  });
  return expanded.join("\n");
}

export function recognizeUnits(input: string): UgUnit[] {
  const SECTION_RE = /^\s*\[[^\]]+\]\s*$/;
  const isEmptyLine = (line: string) => /^\s*$/.test(line);
  const isSectionTitle = (line: string) => SECTION_RE.test(line);
  const runtime = getChordRecognitionRuntime();
  const looksLikeChordLineWithFallback = (line: string) => {
    if (looksLikeChordLine(line, runtime)) return true;
    const trimmed = line.trim();
    if (!trimmed) return false;
    if (splitGluedChords(trimmed) !== null) return true;
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    return tokens.length > 0 && tokens.every((tok) => isChordToken(tok, runtime));
  };

  const rawLines = normalizeWhitespace(input).split("\n");
  const units: UgUnit[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i] ?? "";
    if (isEmptyLine(line)) {
      units.push({ kind: "emptyLine" });
      continue;
    }
    if (isSectionTitle(line)) {
      units.push({ kind: "sectionTitle", title: line.trim() });
      continue;
    }
    if (looksLikeChordLineWithFallback(line)) {
      const next = rawLines[i + 1] ?? "";
      if (
        next.trim() !== "" &&
        !looksLikeChordLineWithFallback(next) &&
        !isSectionTitle(next)
      ) {
        units.push({
          kind: "CMdAe",
          chordLine: tokenizeLyricText(line).flatMap((t) =>
            t.type === "text" ? textTokenToChordTokens(t.value) : [t],
          ),
          lyricLine: tokenizeLyricText(next),
        });
        i++;
        continue;
      }
      const chordOnly = tokenizeLyricText(line).flatMap((t) =>
        t.type === "text" ? textTokenToChordTokens(t.value) : [t],
      );
      units.push({
        kind: "CMdAe",
        chordLine: chordOnly,
        lyricLine: [],
      });
      continue;
    }
    const lyric = tokenizeLyricText(line);
    const converted = tryConvertLyricLineToChordLine(lyric);
    if (converted) {
      units.push({
        kind: "CMdAe",
        chordLine: converted.chordLine,
        lyricLine: converted.lyricLine,
      });
    } else {
      units.push({ kind: "CMdAe", chordLine: [], lyricLine: lyric });
    }
  }
  return units;
}

