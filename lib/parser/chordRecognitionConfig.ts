/**
 * 和弦 token 识别（与 ugParser 行级规则分工）
 *
 * **Token 公式（根模板固定，中间为可配置后缀交替）**
 * ```
 * ^[A-GH](?:#|b)?(?:<后缀片段正则>)*(?:/[A-GH](?:#|b)?)?$
 * ```
 * - 根音：`[A-GH]`（含德语 **H** = B）+ 可选 `#` / `b`
 * - 后缀：零次或多次匹配设置里的 `chordSuffixPart`（`|` 连接的多选分支）
 * - **顺序**：较长分支须写在较短之前，否则引擎会先吃掉前缀（如先匹配 `7` 再无法匹配 `7sus4`）
 * - 低音：`/` + `[A-GH](?:#|b)?`
 * - 标志：`i`
 *
 * **局限**：平面 `|` 列表无法穷举所有组合；正则未命中且开启 **Tonal 回退** 时，会用 `Chord.get` 二次判定，并带长度/大写/解析结果门禁，减轻歌词误切分（如 `As`）。单字母大写 `A` 等仍由正则命中，不走 Tonal。
 *
 * **括号 `\([^)]+\)`**：当前保留略宽匹配；未来可加设置项「严格模式：禁用括号后缀」，本次仅预留说明。
 *
 * **行级（见 ugParser.ts，不在此文件配置）**
 * - `looksLikeChordLine`：一行按 `\S+` 拆 token，命中 `isChordToken` 的比例 ≥ `chordLineRatio` 则视为和弦行
 * - `pairChordLyric`：在和弦行上取 token，对命中的和弦记 `charIndex`
 * - 括号说明行：整行匹配 `parenAnnotationPattern` 时不与上一行和弦误配为歌词
 *
 * **特例**：`N.C.` / `NC` 视为和弦占位。
 */

import { Chord } from "tonal";
import {
  readChordRecognition,
  type ChordRecognitionSaved,
} from "@/lib/chordRecognitionPrefs";

/**
 * 较长后缀写在较短之前，避免错误前缀匹配；`\([^)]+\)` 置前（非常规和弦名常用）。
 * 合并新片段时请保持「长先于短」；设置中的「合并默认后缀」会保留内置顺序并追加用户独有分支。
 */
export const DEFAULT_CHORD_SUFFIX_PART = String.raw`\([^)]+\)|add9sus4|maj9#11|maj7#11|madd9|m9b5|add11|add13|add9|7sus4|7sus2|maj13|m7b5|add4|add2|7b5|7#5|7#11|7b13|7#9|7b9|13b9|13#11|9#11|9b13|maj9|maj7|dim7|sus4|sus2|m9|m7|m6|aug7|6/9|no3|no5|sus|aug|dim|maj|m|69|11|13|9|7|6|5|4|2`;

export const DEFAULT_CHORD_LINE_RATIO = 0.6;

export const DEFAULT_USE_TONAL_FALLBACK = true;

/** Tonal 回退前：`trim` 后最大长度（减轻长歌词碎片误判） */
export const TONAL_CHORD_TOKEN_MAX_LEN = 12;

/** 如 `(3rd ending)` 整行说明 */
export const DEFAULT_PAREN_ANNOTATION_PATTERN = String.raw`^\([^)]*\)\s*$`;

export type ChordRecognitionRuntime = {
  chordTokenRe: RegExp;
  chordLineRatio: number;
  parenAnnotationRe: RegExp;
  useTonalFallback: boolean;
};

const NC_RE = /^N\.?C\.?$/i;

const HAS_UPPERCASE_ASCII = /[A-Z]/;

/** 德语记谱 H = B；仅替换段首根音字母，slash 低音段同样处理。 */
export function normalizeGermanHChordToken(token: string): string {
  const i = token.indexOf("/");
  if (i === -1) {
    return token.replace(/^H/i, "B");
  }
  const head = token.slice(0, i).replace(/^H/i, "B");
  const bass = token.slice(i + 1).replace(/^H/i, "B");
  return `${head}/${bass}`;
}

export function splitChordSuffixAlternates(suffixPart: string): string[] {
  return suffixPart
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);
}

/**
 * 并集去重：先按内置默认顺序输出，再追加「仅用户有」的分支（保持用户在 textarea 中的相对顺序）。
 */
export function mergeChordSuffixParts(
  userPart: string,
  builtinPart: string = DEFAULT_CHORD_SUFFIX_PART,
): string {
  const builtinTokens = splitChordSuffixAlternates(builtinPart);
  const userTokens = splitChordSuffixAlternates(userPart);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of builtinTokens) {
    if (!seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  for (const t of userTokens) {
    if (!seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out.join("|");
}

/**
 * 由后缀片段构造完整和弦 token 正则。后缀须为合法 RegExp **片段**（勿含未转义 `/` 作分隔）。
 */
export function buildChordTokenRegExp(suffixPart: string): RegExp | null {
  const s = suffixPart.trim();
  if (!s) return null;
  try {
    return new RegExp(
      `^(?:[A-GH])(?:#|b)?(?:${s})*(?:/(?:[A-GH])(?:#|b)?)?$`,
      "i",
    );
  } catch {
    return null;
  }
}

export function tryFullPatternRegExp(source: string): RegExp | null {
  const t = source.trim();
  if (!t) return null;
  try {
    return new RegExp(t);
  } catch {
    return null;
  }
}

function clampRatio(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_CHORD_LINE_RATIO;
  return Math.min(1, Math.max(0.3, n));
}

function chordFromTonalLooksValid(ch: ReturnType<typeof Chord.get>): boolean {
  if (ch.empty) return false;
  if (typeof ch.symbol !== "string" || ch.symbol.trim() === "") return false;
  if (!Array.isArray(ch.intervals) || ch.intervals.length === 0) return false;
  return true;
}

function buildDefaultRuntime(): ChordRecognitionRuntime {
  const chordTokenRe = buildChordTokenRegExp(DEFAULT_CHORD_SUFFIX_PART)!;
  const parenAnnotationRe = tryFullPatternRegExp(
    DEFAULT_PAREN_ANNOTATION_PATTERN,
  )!;
  return {
    chordTokenRe,
    chordLineRatio: DEFAULT_CHORD_LINE_RATIO,
    parenAnnotationRe,
    useTonalFallback: DEFAULT_USE_TONAL_FALLBACK,
  };
}

const defaultRuntimeCached = buildDefaultRuntime();

/** 测试与 SSR：不读 localStorage */
export function createDefaultChordRecognitionRuntime(): ChordRecognitionRuntime {
  return {
    chordTokenRe: new RegExp(defaultRuntimeCached.chordTokenRe.source, "i"),
    chordLineRatio: defaultRuntimeCached.chordLineRatio,
    parenAnnotationRe: new RegExp(
      defaultRuntimeCached.parenAnnotationRe.source,
    ),
    useTonalFallback: defaultRuntimeCached.useTonalFallback,
  };
}

function mergePersisted(): ChordRecognitionRuntime {
  const persisted = readChordRecognition();
  const suffix =
    typeof persisted?.chordSuffixPart === "string" &&
    persisted.chordSuffixPart.trim()
      ? persisted.chordSuffixPart.trim()
      : DEFAULT_CHORD_SUFFIX_PART;
  let chordTokenRe = buildChordTokenRegExp(suffix);
  if (!chordTokenRe) {
    if (typeof console !== "undefined" && console.warn) {
      console.warn(
        "[chordly] 和弦后缀正则无效，已回退默认。请打开设置检查。",
      );
    }
    chordTokenRe = buildChordTokenRegExp(DEFAULT_CHORD_SUFFIX_PART)!;
  }

  const ratio = clampRatio(
    typeof persisted?.chordLineRatio === "number"
      ? persisted.chordLineRatio
      : DEFAULT_CHORD_LINE_RATIO,
  );

  const parenSrc =
    typeof persisted?.parenAnnotationPattern === "string" &&
    persisted.parenAnnotationPattern.trim()
      ? persisted.parenAnnotationPattern.trim()
      : DEFAULT_PAREN_ANNOTATION_PATTERN;
  let parenAnnotationRe = tryFullPatternRegExp(parenSrc);
  if (!parenAnnotationRe) {
    if (typeof console !== "undefined" && console.warn) {
      console.warn(
        "[chordly] 说明行正则无效，已回退默认。请打开设置检查。",
      );
    }
    parenAnnotationRe = tryFullPatternRegExp(
      DEFAULT_PAREN_ANNOTATION_PATTERN,
    )!;
  }

  const useTonalFallback =
    persisted?.useTonalFallback === false
      ? false
      : DEFAULT_USE_TONAL_FALLBACK;

  return {
    chordTokenRe,
    chordLineRatio: ratio,
    parenAnnotationRe,
    useTonalFallback,
  };
}

export function getChordRecognitionRuntime(): ChordRecognitionRuntime {
  if (typeof window === "undefined") return createDefaultChordRecognitionRuntime();
  return mergePersisted();
}

/** 当前生效的完整和弦 token 正则源码（供设置里只读展示） */
export function formatChordTokenRegExpSource(rt: ChordRecognitionRuntime): string {
  return rt.chordTokenRe.toString();
}

export function isChordToken(
  s: string,
  rt: ChordRecognitionRuntime = getChordRecognitionRuntime(),
): boolean {
  const t = s.trim();
  if (!t) return false;
  if (NC_RE.test(t)) return true;
  if (rt.chordTokenRe.test(t)) return true;
  if (!rt.useTonalFallback) return false;
  if (t.length > TONAL_CHORD_TOKEN_MAX_LEN) return false;
  if (!HAS_UPPERCASE_ASCII.test(t)) return false;
  const forTonal = normalizeGermanHChordToken(t);
  return chordFromTonalLooksValid(Chord.get(forTonal));
}

export function looksLikeChordLine(
  line: string,
  rt: ChordRecognitionRuntime = getChordRecognitionRuntime(),
): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  const tokens = trimmed.match(/\S+/g) ?? [];
  if (tokens.length === 0) return false;
  let chordHits = 0;
  for (const tok of tokens) {
    if (isChordToken(tok, rt)) chordHits++;
  }
  return chordHits / tokens.length >= rt.chordLineRatio;
}

export function isParenAnnotationLine(
  trim: string,
  rt: ChordRecognitionRuntime,
): boolean {
  return rt.parenAnnotationRe.test(trim);
}

/** 校验用户即将保存的配置；通过则返回可写入对象 */
export function validateChordRecognitionInput(input: {
  chordSuffixPart: string;
  chordLineRatio: number;
  parenAnnotationPattern: string;
  useTonalFallback?: boolean;
}):
  | { ok: true; saved: ChordRecognitionSaved }
  | { ok: false; message: string } {
  const chordSuffixPart = input.chordSuffixPart.trim();
  if (!buildChordTokenRegExp(chordSuffixPart)) {
    return { ok: false, message: "和弦后缀片段无法组成合法正则，请检查括号与转义。" };
  }
  const ratio = clampRatio(input.chordLineRatio);
  const parenAnnotationPattern = input.parenAnnotationPattern.trim();
  if (!tryFullPatternRegExp(parenAnnotationPattern)) {
    return { ok: false, message: "说明行正则无效。" };
  }
  return {
    ok: true,
    saved: {
      chordSuffixPart,
      chordLineRatio: ratio,
      parenAnnotationPattern,
      useTonalFallback: input.useTonalFallback !== false,
    },
  };
}
