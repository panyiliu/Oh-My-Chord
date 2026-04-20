/**
 * 抓取结果解析（纯函数，供 fetch-from-url 与 UG Playwright 引擎共用）
 */

export const BLOCKED_HINTS = [
  "cf-challenge",
  "turnstile",
  "checking your browser",
  "just a moment",
  "challenge-platform",
  "attention required",
];

export function normalizeText(text: string): string {
  return text.replace(/\r/g, "").trim();
}

export function isBlockedHtml(html: string): boolean {
  const lower = html.toLowerCase();
  return BLOCKED_HINTS.some((s) => lower.includes(s));
}

/** 与参考项目 is_ug_tab_ready / 原 looksLikeChordText 对齐 */
export function looksLikeChordText(text: string): boolean {
  const lines = text
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  if (lines.length < 12) return false;
  const chordish = lines.filter((line) =>
    /(^|\s)[A-G](#|b)?(m|maj|min|dim|aug|sus|add)?\d*(\/[A-G](#|b)?)?(\s|$)/i.test(line),
  );
  if (chordish.length < 6) return false;
  const lower = text.toLowerCase();
  return ![
    "checking your browser",
    "just a moment",
    "cloudflare",
    "turnstile",
    "安全验证",
  ].some((k) => lower.includes(k));
}

/** 对齐参考项目 `is_ug_tab_ready`（与 `looksLikeChordText` 略不同） */
const UG_CHORD_RE = /\b[A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add)?\d*\b/gi;

export function isUgTabReady(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  const lines = t.split("\n").filter((ln) => ln.trim());
  if (lines.length < 12) return false;
  const chords = t.match(UG_CHORD_RE) ?? [];
  if (chords.length < 6) return false;
  const lowered = t.toLowerCase();
  if (
    [
      "checking your browser",
      "just a moment",
      "cloudflare",
      "turnstile",
      "ad blocker",
    ].some((k) => lowered.includes(k))
  ) {
    return false;
  }
  return true;
}

/** UG `<pre>` innerHTML → 纯文本（对齐参考 `_html_to_text_preserve_space`） */
export function preHtmlToUgText(html: string): string {
  let h = html.replace(/<br\s*\/?>/gi, "\n");
  h = h.replace(/<[^>]*>/g, "");
  const text = h
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n{2,}/g, "\n").trim();
}

export function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export function htmlFragmentToText(raw: string): string {
  const withBreaks = raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:p|div|li|tr|h\d)[^>]*>/gi, "\n");
  const noTags = withBreaks.replace(/<[^>]*>/g, "");
  return normalizeText(decodeHtmlEntities(decodeHtmlEntities(noTags)));
}

function extractPreFromHtml(pageHtml: string): string | null {
  const m = pageHtml.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  if (!m?.[1]) return null;
  return htmlFragmentToText(m[1]);
}

function extractJsStoreDataContent(pageHtml: string): string | null {
  const m = pageHtml.match(/<div[^>]*class="js-store"[^>]*data-content="([\s\S]*?)"/i);
  if (!m?.[1]) return null;
  return decodeHtmlEntities(m[1]);
}

function collectStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => collectStrings(x, out));
  else if (v && typeof v === "object")
    Object.values(v).forEach((x) => collectStrings(x, out));
  return out;
}

function scoreTabCandidate(text: string): number {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const newlineCount = (normalized.match(/\n/g) ?? []).length;
  const chordHits =
    normalized.match(
      /\b(?:[A-G](?:#|b)?(?:m|maj|min|sus|dim|aug)?\d?(?:\/[A-G](?:#|b)?)?)\b/g,
    )?.length ?? 0;
  let score = 0;
  if (newlineCount > 10) score += 20;
  if (newlineCount > 30) score += 20;
  score += Math.min(chordHits, 40);
  if (normalized.length > 300) score += 10;
  return score;
}

function extractFromJsStore(pageHtml: string): string | null {
  const encoded = extractJsStoreDataContent(pageHtml);
  if (!encoded) return null;
  try {
    const data = JSON.parse(encoded) as unknown;
    const candidates = collectStrings(data)
      .map((s) => htmlFragmentToText(s))
      .map((t) => ({ text: t, score: scoreTabCandidate(t) }))
      .filter((x) => x.score >= 35)
      .sort((a, b) => b.score - a.score);
    return candidates[0]?.text ?? null;
  } catch {
    return null;
  }
}

export function parseTabFromHtml(pageHtml: string): string {
  const fromStore = extractFromJsStore(pageHtml);
  if (fromStore) return fromStore;
  const fromPre = extractPreFromHtml(pageHtml);
  if (fromPre) return fromPre;
  throw new Error("页面中未检测到可解析的谱面结构（js-store/pre）");
}

export type FetchMode = "api" | "simulate";

export function assertUsableTabText(text: string, mode: FetchMode): string {
  const normalized = normalizeText(text);
  if (!normalized) throw new Error("抓取成功但未提取到文本");
  if (!looksLikeChordText(normalized)) {
    throw new Error(
      mode === "simulate"
        ? "模拟抓取完成，但未检测到和弦谱正文（可能仍在验证页或落地页）。"
        : "API 抓取未检测到和弦谱正文（可能被反爬页面拦截）。",
    );
  }
  return normalized;
}

export function isUgDomain(url: string): boolean {
  const host = new URL(url).hostname.toLowerCase();
  return (
    host.includes("ultimate-guitar.com") || host.includes("tabs.ultimate-guitar.com")
  );
}

export function getDomain(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}
