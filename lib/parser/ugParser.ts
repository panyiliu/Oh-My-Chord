import { newId } from "@/lib/id";
import { padLyricToChordExtent } from "@/lib/lyricChordLayout";
import type { LyricLine, ParsedSongMeta, Section } from "@/lib/types";
import {
  getChordRecognitionRuntime,
  isChordToken,
  isParenAnnotationLine,
  looksLikeChordLine,
  type ChordRecognitionRuntime,
} from "@/lib/parser/chordRecognitionConfig";

const SECTION_RE = /^\[([^\]]+)\]\s*$/;

export type ParseUgTextOptions = {
  /** 测试或固定规则时传入；默认读 localStorage + 内置默认 */
  runtime?: ChordRecognitionRuntime;
};

/**
 * 和弦独占一行且无对应歌词时，用与和弦行等长的空白占位作「虚拟歌词」，
 * 这样 `charIndex` 可取和弦在和弦行中的真实列号，预览里不会全部挤在 0～1ch。
 */
function spacerLyricForChordOnlyLine(chordLine: string): string {
  return " ".repeat(Math.max(1, chordLine.length));
}

function shouldMergeLyricContinuation(prev: LyricLine, cont: string): boolean {
  if (!prev.chords.length) return false;
  if (!prev.lyric.trim()) return false;
  const t = cont.trim();
  if (!t || t.length > 48) return false;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length > 4) return false;
  const prevTrim = prev.lyric.trimEnd();
  if (/[.!?…]\s*$/.test(prevTrim) && t.length > 10) return false;
  return true;
}

export function pairChordLyric(
  chordLine: string,
  lyricLine: string,
  rt: ChordRecognitionRuntime = getChordRecognitionRuntime(),
): LyricLine {
  const chords: LyricLine["chords"] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(chordLine)) !== null) {
    const tok = m[0];
    if (isChordToken(tok, rt)) {
      chords.push({ chord: tok, charIndex: m.index });
    }
  }
  return padLyricToChordExtent({
    lyric: lyricLine,
    chords,
    chordSourceLine: chordLine,
  });
}

const INLINE_BRACKET_RE = /\[([^\]]+)\]/g;

/**
 * 将歌词行中的 `[Am]` 等行内和弦转为 `chords` + 去括号歌词；无有效和弦则返回 null。
 */
export function pairInlineChordBrackets(
  rawLine: string,
  rt: ChordRecognitionRuntime = getChordRecognitionRuntime(),
): LyricLine | null {
  INLINE_BRACKET_RE.lastIndex = 0;
  if (!INLINE_BRACKET_RE.test(rawLine)) return null;
  INLINE_BRACKET_RE.lastIndex = 0;

  const chords: LyricLine["chords"] = [];
  let lyric = "";
  let i = 0;
  let hit = false;

  while (i < rawLine.length) {
    INLINE_BRACKET_RE.lastIndex = i;
    const m = INLINE_BRACKET_RE.exec(rawLine);
    if (!m) {
      lyric += rawLine.slice(i);
      break;
    }
    lyric += rawLine.slice(i, m.index);
    const inner = m[1]!.trim();
    if (isChordToken(inner, rt)) {
      hit = true;
      chords.push({ chord: inner, charIndex: lyric.length });
    } else {
      lyric += m[0]!;
    }
    i = m.index + m[0]!.length;
  }

  if (!hit) return null;
  return padLyricToChordExtent({ lyric, chords });
}

function emptySection(label: string): Section {
  return { id: newId(), label, lines: [] };
}

/**
 * Parse UG-style pasted text into sections and lines.
 */
export function parseUgText(
  raw: string,
  options?: ParseUgTextOptions,
): ParsedSongMeta {
  const rt = options?.runtime ?? getChordRecognitionRuntime();
  const lines = raw.split(/\r?\n/);
  let title = "未命名";
  let artist = "";
  let key: string | undefined;
  let capo: number | undefined;
  let speed: string | undefined;
  let transposeMeta: string | undefined;
  let i = 0;

  while (i < lines.length && lines[i].trim() === "") i++;

  while (i < lines.length) {
    const t = lines[i].trim();
    const mTitle = t.match(/^title\s*:\s*(.+)$/i);
    const mArtist = t.match(/^artist\s*:\s*(.+)$/i);
    const mKey = t.match(/^key\s*:\s*(.+)$/i);
    const mCapo = t.match(/^capo\s*:\s*(\d+)\s*$/i);
    const mSpeed = t.match(/^speed\s*:\s*(.+)$/i);
    const mTr = t.match(/^(?:tr\.|transpose)\s*:\s*(.+)$/i);
    if (mTitle) {
      title = mTitle[1].trim();
      i++;
      continue;
    }
    if (mArtist) {
      artist = mArtist[1].trim();
      i++;
      continue;
    }
    if (mKey) {
      key = mKey[1].trim();
      i++;
      continue;
    }
    if (mCapo) {
      capo = Number.parseInt(mCapo[1], 10);
      i++;
      continue;
    }
    if (mSpeed) {
      speed = mSpeed[1].trim();
      i++;
      continue;
    }
    if (mTr) {
      transposeMeta = mTr[1].trim();
      i++;
      continue;
    }
    if (SECTION_RE.test(t)) break;

    break;
  }

  const sections: Section[] = [];
  /** 无隐式「主歌」；首段正文前用 `null`，首行内容出现时再建段（label 可为空表示前言） */
  let current: Section | null = null;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trim = rawLine.trim();
    if (trim === "") {
      i++;
      continue;
    }

    if (SECTION_RE.test(trim)) {
      const label = SECTION_RE.exec(trim)![1].trim();
      if (current !== null && current.lines.length > 0) {
        sections.push(current);
      }
      current = emptySection(label);
      i++;
      continue;
    }

    if (current === null) {
      current = emptySection("");
    }

    const next = i + 1 < lines.length ? lines[i + 1] : "";
    const nextTrim = next.trim();

    if (
      looksLikeChordLine(rawLine, rt) &&
      nextTrim !== "" &&
      !looksLikeChordLine(next, rt)
    ) {
      if (isParenAnnotationLine(nextTrim, rt)) {
        current.lines.push(
          pairChordLyric(rawLine, spacerLyricForChordOnlyLine(rawLine), rt),
        );
        i += 1;
        continue;
      }
      current.lines.push(pairChordLyric(rawLine, next, rt));
      i += 2;
      continue;
    }

    if (
      looksLikeChordLine(rawLine, rt) &&
      (nextTrim === "" || looksLikeChordLine(next, rt))
    ) {
      current.lines.push(
        pairChordLyric(rawLine, spacerLyricForChordOnlyLine(rawLine), rt),
      );
      i += 1;
      continue;
    }

    const inline = pairInlineChordBrackets(rawLine, rt);
    if (inline) {
      current.lines.push(inline);
    } else {
      const last = current.lines[current.lines.length - 1];
      if (last && shouldMergeLyricContinuation(last, rawLine)) {
        last.lyric = `${last.lyric.trimEnd()} ${trim}`;
      } else {
        current.lines.push({ lyric: rawLine, chords: [] });
      }
    }
    i++;
  }

  if (current !== null && current.lines.length > 0) {
    sections.push(current);
  }

  return { title, artist, key, capo, speed, transposeMeta, sections };
}
