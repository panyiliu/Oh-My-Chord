import type { UgTemplateConfig, UgTemplateMeta } from "@/lib/types";

const SECTION_RE = /^\[[^\]]+\]\s*$/;
const CHORD_LINE_RE = /^[A-G][A-Za-z0-9#b/()+\-.\s]*$/;

function toRegExp(src: string, flags = "i"): RegExp | null {
  try {
    return new RegExp(src, flags);
  } catch {
    return null;
  }
}

export const DEFAULT_UG_TEMPLATE: UgTemplateConfig = {
  titleArtistPattern: String.raw`^(.*?)\s+Chords by\s+(.*)$`,
  keyPattern: String.raw`key:\s*([^\n]+)`,
  capoPattern: String.raw`capo:\s*([^\n]+)`,
  startBoundaryPattern: String.raw`^\[[^\]]+\]\s*$|^[A-G][A-Za-z0-9#b/()+\-.\s]*$`,
  stopBoundaryPattern: String.raw`^X$`,
  uiNoisePattern: String.raw`\d[\d,]*\s*(views|saves|comments)|author.*difficulty|^(tabs|courses|songbooks|articles|forums|publish tab|pro\+|search|rating|play next|get effects|seen recently|related tabs|all artists|discover|about ug|site rules|advertise|support|legal|terms of service|privacy policy|dmca|accessibility statement|language|hot chords|apple store|google play|huawei store|©|ultimate-guitar\.com)\b|^last update:|^please, rate this tab`,
};

export function normalizeUgText(text: string): string {
  let out = text;
  out = out.replace(/(Tuning:[^\n]*?)(Key:)/gi, "$1\n$2");
  out = out.replace(/(Key:[^\n]*?)(Capo:)/gi, "$1\n$2");
  return out;
}

function looksLikeChordLine(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  if (!CHORD_LINE_RE.test(t)) return false;
  const tokens = t.match(/\S+/g) ?? [];
  if (tokens.length === 0) return false;
  const chordLike = tokens.filter((x) => /^[A-G](?:#|b)?(?:m|maj|min|sus|dim|aug|add|\d|\/|\(|\)|\+|-|b|#)*$/i.test(x)).length;
  return chordLike / tokens.length >= 0.6;
}

export function detectUgFormat(raw: string, template: UgTemplateConfig = DEFAULT_UG_TEMPLATE): boolean {
  const text = normalizeUgText(raw);
  const lines = text.split(/\r?\n/);
  const hasSection = lines.some((l) => SECTION_RE.test(l.trim()));
  const chordLineCount = lines.filter((l) => looksLikeChordLine(l)).length;
  const startBoundary = toRegExp(template.startBoundaryPattern, "i");
  const hasStartBoundary = startBoundary ? lines.some((l) => startBoundary.test(l.trim())) : false;
  // Allow "cleaned UG body" to pass on re-parse: section + chord-shape is enough.
  return hasSection && chordLineCount >= 2 && hasStartBoundary;
}

function parseTitleArtist(raw: string, pattern: string): { title?: string; artist?: string } {
  const re = toRegExp(pattern, "i");
  if (!re) return {};
  for (const line of raw.split(/\r?\n/)) {
    const m = line.trim().match(re);
    if (m && m[1] && m[2]) {
      return { title: m[1].trim(), artist: m[2].trim() };
    }
  }
  return {};
}

function parseMetaValue(raw: string, pattern: string): string | undefined {
  const re = toRegExp(pattern, "i");
  if (!re) return undefined;
  const m = raw.match(re);
  if (!m || !m[1]) return undefined;
  return m[1].trim();
}

function parseCapo(raw: string, pattern: string): number | undefined {
  const value = parseMetaValue(raw, pattern);
  if (!value) return undefined;
  if (/^no capo$/i.test(value) || /^none$/i.test(value)) return 0;
  const m = value.match(/(\d+)/);
  if (!m) return undefined;
  return Number.parseInt(m[1], 10);
}

export function extractUgMeta(raw: string, template: UgTemplateConfig = DEFAULT_UG_TEMPLATE): UgTemplateMeta {
  const text = normalizeUgText(raw);
  const titleArtist = parseTitleArtist(text, template.titleArtistPattern);
  const key = parseMetaValue(text, template.keyPattern);
  const capo = parseCapo(text, template.capoPattern);
  return {
    title: titleArtist.title,
    artist: titleArtist.artist,
    key,
    capo,
  };
}

export function cleanUgRawOnce(raw: string, template: UgTemplateConfig = DEFAULT_UG_TEMPLATE): string {
  const text = normalizeUgText(raw);
  const lines = text.split(/\r?\n/);
  const uiNoise = toRegExp(template.uiNoisePattern, "i");
  const stopBoundary = toRegExp(template.stopBoundaryPattern, "i");
  const startBoundary = toRegExp(template.startBoundaryPattern, "i");
  const out: string[] = [];
  let started = false;

  for (const line of lines) {
    const trim = line.trim();
    if (stopBoundary?.test(trim)) break;
    if (uiNoise?.test(trim)) continue;
    if (/^tuning:/i.test(trim) || /^speed$/i.test(trim) || /^tr\./i.test(trim)) continue;
    if (!started) {
      if (startBoundary?.test(trim)) {
        started = true;
      } else {
        continue;
      }
    }
    out.push(line);
  }

  while (out.length > 0 && out[0].trim() === "") out.shift();
  while (out.length > 0 && out[out.length - 1]!.trim() === "") out.pop();
  return out.join("\n");
}

export function parseUgByTemplate(raw: string, template: UgTemplateConfig = DEFAULT_UG_TEMPLATE): {
  cleanedRaw: string;
  meta: UgTemplateMeta;
  missingMeta: Array<keyof UgTemplateMeta>;
} {
  const cleanedRaw = cleanUgRawOnce(raw, template);
  const meta = extractUgMeta(raw, template);
  const missingMeta = (["title", "artist", "key", "capo"] as Array<keyof UgTemplateMeta>).filter(
    (k) => meta[k] === undefined || meta[k] === "",
  );
  return { cleanedRaw, meta, missingMeta };
}
