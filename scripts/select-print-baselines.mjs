/**
 * Suggest baseline SONG_ID candidates from local data/scores/*.json.
 *
 * Heuristics:
 * - rawText length (longer tends to multi-page / edge cases)
 * - presence of many section markers like [Verse], [Chorus]
 *
 * Usage:
 *   node scripts/select-print-baselines.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "data", "scores");
const files = readdirSync(dir).filter((x) => x.endsWith(".json"));

function safeJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function countSections(rawText) {
  if (typeof rawText !== "string") return 0;
  const m = rawText.match(/^\s*\[[^\]]+\]\s*$/gm);
  return m ? m.length : 0;
}

const rows = [];
for (const f of files) {
  const full = join(dir, f);
  const j = safeJson(full);
  if (!j) continue;
  const rawText = typeof j.rawText === "string" ? j.rawText : "";
  rows.push({
    id: j.id ?? f.replace(/\.json$/, ""),
    title: j.title ?? "",
    artist: j.artist ?? "",
    rawLen: rawText.length,
    lines: rawText.split(/\r?\n/).length,
    sections: countSections(rawText),
  });
}

rows.sort((a, b) => b.rawLen - a.rawLen);

const top = rows.slice(0, 12);
// eslint-disable-next-line no-console
console.log(
  JSON.stringify({
    total: rows.length,
    topByRawTextLength: top,
  }),
);

