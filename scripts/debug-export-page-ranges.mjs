/**
 * Compare /api/export-pdf with pageRanges ON vs OFF.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3001 SONG_ID=<id> node scripts/debug-export-page-ranges.mjs
 *   BASE_URL=http://127.0.0.1:3001 SONG_ID=<id> PRINT_QUERY='ff_print_zoom=0&ff_single_page_auto_height=0' node scripts/debug-export-page-ranges.mjs
 */
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";

const LOG = join(process.cwd(), "debug-export-page-ranges.log");
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const SONG_ID = process.env.SONG_ID ?? "f28289ca-aa41-45e5-b181-907c87f0b49b";
const PRINT_QUERY = (process.env.PRINT_QUERY ?? "").trim().replace(/^\?/, "");

function readSongSnapshot(songId) {
  const raw = readFileSync(join(process.cwd(), "data", "scores", `${songId}.json`), "utf8");
  const song = JSON.parse(raw);
  return {
    id: song.id,
    title: song.title ?? "Untitled",
    artist: song.artist ?? "",
    rawText: song.rawText ?? "",
    style: song.style ?? {},
  };
}

function buildPrintUrl(base, songId, extraQuery) {
  const suffix = extraQuery ? `&${extraQuery}` : "";
  void base;
  return `/print/${songId}?show_meta=0${suffix}`;
}

async function exportOnce({ pageRanges, printUrl, snapshot }) {
  const payload = {
    song: {
      id: snapshot.id,
      title: snapshot.title,
      artist: snapshot.artist,
    },
    rawText: snapshot.rawText,
    style: snapshot.style,
    paper: { kind: "A4" },
    marginsMm: { top: 12, right: 12, bottom: 12, left: 12 },
    twoColumn: false,
    includeMeta: false,
    printUrl,
  };
  if (typeof pageRanges === "boolean") {
    payload.exportFeatureFlags = { pageRanges };
  }

  const res = await fetch(`${BASE.replace(/\/$/, "")}/api/export-pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`export failed (${res.status}): ${txt.slice(0, 240)}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  return {
    status: res.status,
    pages: pdf.getPageCount(),
    bytes: arrayBuffer.byteLength,
  };
}

function logLine(obj) {
  appendFileSync(LOG, `${JSON.stringify(obj)}\n`, "utf8");
}

const snapshot = readSongSnapshot(SONG_ID);
const printUrl = buildPrintUrl(BASE, SONG_ID, PRINT_QUERY);
const startedAt = Date.now();

const on = await exportOnce({ pageRanges: true, printUrl, snapshot });
const off = await exportOnce({ pageRanges: false, printUrl, snapshot });
const omitted = await exportOnce({ pageRanges: undefined, printUrl, snapshot });

const result = {
  songId: SONG_ID,
  printUrl,
  printQuery: PRINT_QUERY || null,
  withPageRanges: on,
  withoutPageRanges: off,
  omittedPageRanges: omitted,
  samePages: on.pages === off.pages,
  omittedEqualsOff: omitted.pages === off.pages,
  startedAt,
  elapsedMs: Date.now() - startedAt,
};

logLine({
  sessionId: "print-phase3",
  location: "scripts/debug-export-page-ranges.mjs",
  message: "compare export pages with pageRanges on/off",
  data: result,
  timestamp: Date.now(),
});

console.log(JSON.stringify(result));

