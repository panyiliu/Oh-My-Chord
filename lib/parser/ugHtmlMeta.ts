import type { UgTemplateMeta } from "@/lib/types";

function decodeHtml(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .trim();
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function cleanTitle(value: string | undefined): string | undefined {
  if (!value) return undefined;
  let next = decodeHtml(normalizeWhitespace(value));
  next = next.replace(/\s*@\s*Ultimate-Guitar\.Com\s*$/i, "");
  next = next.replace(/\s*[-|]\s*Ultimate-Guitar(?:\.Com)?\s*$/i, "");
  next = next.replace(/\s*\((?:chords|tabs?|ukulele|bass|pro)\)\s*$/i, "");
  next = next.replace(/\s+Chords\s+by\s+.+$/i, "");
  next = next.replace(/^\s*[^-]+-\s+(.+?)\s*\((?:chords|tabs?|ukulele|bass|pro)\)\s*$/i, "$1");
  next = normalizeWhitespace(next);
  return next || undefined;
}

function cleanArtist(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const next = decodeHtml(normalizeWhitespace(value));
  return next || undefined;
}

function parseMetaTag(html: string, attr: string, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]*${attr}=["']${escaped}["'][^>]*content=["']([^"']+)["'][^>]*>`, "i"),
    new RegExp(`<meta[^>]*content=["']([^"']+)["'][^>]*${attr}=["']${escaped}["'][^>]*>`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtml(match[1]);
  }
  return undefined;
}

function parseTitleTag(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1] ? decodeHtml(match[1]) : undefined;
}

function parseCapoFromText(value: string | undefined): number | undefined {
  if (!value) return undefined;
  if (/capo:\s*(?:no capo|none)\b/i.test(value)) return 0;
  const match = value.match(/capo:\s*(\d+)/i);
  if (!match?.[1]) return undefined;
  return Number.parseInt(match[1], 10);
}

function parseKeyFromText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const match = value.match(/key:\s*([A-G][#b]?(?:m|maj|min|sus|dim|aug)?)/i);
  return match?.[1] ? match[1].trim() : undefined;
}

function parseTitleArtistPair(value: string | undefined): Pick<UgTemplateMeta, "title" | "artist"> {
  if (!value) return {};
  const cleaned = normalizeWhitespace(value);
  const match = cleaned.match(/^(.+?)\s*-\s*(.+?)\s*\((?:chords|tabs?|ukulele|bass|pro)\)$/i);
  if (!match?.[1] || !match?.[2]) return {};
  return {
    artist: cleanArtist(match[1]),
    title: cleanTitle(match[2]),
  };
}

function parseJsonScripts(html: string): Array<Record<string, unknown>> {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const out: Array<Record<string, unknown>> = [];
  for (const block of blocks) {
    const raw = block[1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        out.push(
          ...parsed.filter((x): x is Record<string, unknown> => !!x && typeof x === "object"),
        );
      } else if (parsed && typeof parsed === "object") {
        out.push(parsed as Record<string, unknown>);
      }
    } catch {
      continue;
    }
  }
  return out;
}

export function extractUgHtmlMeta(html: string): UgTemplateMeta {
  const scripts = parseJsonScripts(html);

  let title: string | undefined;
  let artist: string | undefined;
  let key: string | undefined;
  let capo: number | undefined;

  for (const item of scripts) {
    if (!title && typeof item.name === "string") {
      const pair = parseTitleArtistPair(item.name);
      title = pair.title ?? cleanTitle(item.name);
      artist = pair.artist ?? artist;
    }
    const byArtist = item.byArtist;
    if (!artist && byArtist && typeof byArtist === "object" && typeof (byArtist as Record<string, unknown>).name === "string") {
      artist = cleanArtist((byArtist as Record<string, unknown>).name as string);
    }
    const composer = item.composer;
    if (!artist && composer && typeof composer === "object" && typeof (composer as Record<string, unknown>).name === "string") {
      artist = cleanArtist((composer as Record<string, unknown>).name as string);
    }
    if (typeof item.text === "string") {
      key ??= parseKeyFromText(item.text);
      capo ??= parseCapoFromText(item.text);
    }
  }

  const ogTitle = parseMetaTag(html, "property", "og:title");
  if (!title || !artist) {
    const pair = parseTitleArtistPair(ogTitle);
    title ??= pair.title ?? cleanTitle(ogTitle);
    artist ??= pair.artist;
  }

  const titleTag = parseTitleTag(html);
  if (!title || !artist) {
    const cleanedTitleTag = titleTag?.replace(/\s*@\s*Ultimate-Guitar\.Com\s*$/i, "").trim();
    const byMatch = cleanedTitleTag?.match(/^(.+?)\s+chords\s+by\s+(.+)$/i);
    if (byMatch?.[1] && byMatch?.[2]) {
      title ??= cleanTitle(byMatch[1]);
      artist ??= cleanArtist(byMatch[2]);
    } else {
      const pair = parseTitleArtistPair(cleanedTitleTag);
      title ??= pair.title ?? cleanTitle(cleanedTitleTag);
      artist ??= pair.artist;
    }
  }

  const keywords = parseMetaTag(html, "name", "keywords");
  if ((!title || !artist) && keywords) {
    const first = keywords.split(",")[0]?.trim();
    const pair = parseTitleArtistPair(first);
    title ??= pair.title;
    artist ??= pair.artist;
  }

  return {
    title,
    artist,
    key,
    capo,
  };
}
