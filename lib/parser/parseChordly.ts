import { newId } from "@/lib/id";
import type { UgToken, UgUnit } from "@/lib/layout/ugTypes";
import { pairInlineChordBrackets } from "@/lib/parser/ugParser";
import { recognizeUnits } from "@/lib/parser/recognizeUnits";
import type { ParsedSongMeta, Section } from "@/lib/types";

export type ParseUgTextOptions = {
  /** 已废弃：不再支持首行/次行隐式标题艺人推断 */
  implicitSongHeader?: boolean;
};

/** 可插拔规则标识（后续可接外部 JSON） */
export type ParserRuleId = "pipeBars" | "ugBase";

export const DEFAULT_PARSER_RULES: ParserRuleId[] = ["pipeBars", "ugBase"];

export class ParseChordlyError extends Error {
  readonly lineNumber: number;
  constructor(lineNumber: number, message: string) {
    super(message);
    this.name = "ParseChordlyError";
    this.lineNumber = lineNumber;
  }
}

/**
 * 将 `|Am G|C|` 类管道行转为空格对齐和弦行，便于沿用 UG 解析。
 */
export function preprocessPipeBars(raw: string): string {
  const lines = raw.split(/\r?\n/);
  return lines
    .map((line) => {
      const t = line.trim();
      if (t.startsWith("|") && t.endsWith("|") && t.length > 2) {
        const inner = t.slice(1, -1);
        const parts = inner
          .split("|")
          .map((p) => p.trim())
          .filter(Boolean);
        return parts.join("    ");
      }
      return line;
    })
    .join("\n");
}

function applyRules(raw: string, rules: ParserRuleId[]): string {
  let t = raw;
  for (const r of rules) {
    if (r === "pipeBars") t = preprocessPipeBars(t);
  }
  return t;
}

function tokenizeToText(tokens: UgToken[]): string {
  return tokens.map((t) => t.value).join("");
}

function chordsFromChordTokens(tokens: UgToken[]): { chord: string; charIndex: number }[] {
  const out: { chord: string; charIndex: number }[] = [];
  let col = 0;
  for (const t of tokens) {
    if (t.type === "chord") out.push({ chord: t.value, charIndex: col });
    col += t.value.length;
  }
  return out;
}

function readMeta(raw: string) {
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
    if (mTitle) title = mTitle[1].trim();
    else if (mArtist) artist = mArtist[1].trim();
    else if (mKey) key = mKey[1].trim();
    else if (mCapo) capo = Number.parseInt(mCapo[1], 10);
    else if (mSpeed) speed = mSpeed[1].trim();
    else if (mTr) transposeMeta = mTr[1].trim();
    else {
      break;
    }
    i++;
  }
  return { title, artist, key, capo, speed, transposeMeta };
}

function unitsToSections(units: UgUnit[]): Section[] {
  const sections: Section[] = [];
  let current: Section = { id: newId(), label: "", lines: [] };
  let lastWasEmptyLine = false;
  for (const u of units) {
    if (u.kind === "sectionTitle") {
      if (current.lines.length > 0 || current.label) sections.push(current);
      current = { id: newId(), label: u.title.replace(/^\[|\]$/g, ""), lines: [] };
      lastWasEmptyLine = false;
      continue;
    }
    if (u.kind === "emptyLine") {
      if (!lastWasEmptyLine && current.lines.length > 0) {
        current.lines.push({ lyric: "", chords: [], chordSourceLine: "" });
      }
      lastWasEmptyLine = true;
      continue;
    }
    const lyric = tokenizeToText(u.lyricLine);
    const chords = chordsFromChordTokens(u.chordLine);
    if (chords.length === 0) {
      const inline = pairInlineChordBrackets(lyric);
      if (inline) {
        current.lines.push(inline);
        lastWasEmptyLine = false;
        continue;
      }
    }
    current.lines.push({ lyric, chords, chordSourceLine: tokenizeToText(u.chordLine) });
    lastWasEmptyLine = false;
  }
  if (current.lines.length > 0 || current.label) sections.push(current);
  return sections;
}

/** Chordly 统一解析入口：管道预处理 + strict-first recognizeUnits。 */
export function parseSongChordly(
  raw: string,
  rules: ParserRuleId[] = DEFAULT_PARSER_RULES,
  _options?: ParseUgTextOptions,
): ParsedSongMeta {
  try {
    const normalized = applyRules(raw, rules);
    const meta = readMeta(normalized);
    const units = recognizeUnits(normalized);
    const sections = unitsToSections(units);
    return { ...meta, sections };
  } catch (e) {
    throw new ParseChordlyError(
      1,
      e instanceof Error ? e.message : "解析失败",
    );
  }
}
