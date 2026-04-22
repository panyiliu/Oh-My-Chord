/**
 * Stage 3 regression matrix runner for print safeguards.
 *
 * It executes `debug-print-automation.mjs` across baseline songs and flag combinations,
 * then writes a compact NDJSON summary for artifact review.
 */
import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const LOG = process.env.MATRIX_LOG_PATH
  ? join(process.cwd(), process.env.MATRIX_LOG_PATH)
  : join(process.cwd(), "debug-print-stage3-matrix.log");
const TRUNCATE =
  (process.env.MATRIX_LOG_TRUNCATE ?? "1").trim() !== "0";
const SONG_IDS = (
  process.env.SONG_IDS ??
  "ac00a2e6-474c-4fdc-ab35-bd477b7fd2f6,71da3dee-1691-4440-a835-914bcc67ff3e,9c610d27-fa0d-4430-8f49-efd112f0e6aa"
)
  .split(",")
  .map((x) => x.trim())
  .filter(Boolean);

const scenarios = [
  { name: "default", printQuery: "" },
  { name: "zoom_off", printQuery: "ff_print_zoom=0" },
  { name: "single_auto_height_off", printQuery: "ff_single_page_auto_height=0" },
  {
    name: "zoom_off_and_single_auto_height_off",
    printQuery: "ff_print_zoom=0&ff_single_page_auto_height=0",
  },
];

function logLine(obj) {
  appendFileSync(LOG, `${JSON.stringify(obj)}\n`, "utf8");
}

if (TRUNCATE) {
  writeFileSync(LOG, "", "utf8");
}

for (const scenario of scenarios) {
  for (const songId of SONG_IDS) {
    const env = {
      ...process.env,
      BASE_URL: BASE,
      SONG_ID: songId,
      PRINT_QUERY: scenario.printQuery,
    };
    const r = spawnSync("node", ["scripts/debug-print-automation.mjs"], {
      cwd: process.cwd(),
      env,
      encoding: "utf8",
    });
    const line = (r.stdout ?? "")
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
      .find((x) => x.startsWith("{") && x.endsWith("}"));
    const parsed = line ? JSON.parse(line) : null;
    const record = {
      scenario: scenario.name,
      songId,
      ok: r.status === 0 && Boolean(parsed),
      status: r.status,
      parsed,
      stderr: (r.stderr ?? "").slice(0, 2000),
      timestamp: Date.now(),
    };
    logLine(record);
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(record));
  }
}

