/**
 * Validate export-pdf works with printUrl using snapshot_key (no huge snapshot=).
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 SONG_ID=<id> node scripts/debug-export-snapshot-key.mjs
 */
import { PDFDocument } from "pdf-lib";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const SONG_ID = process.env.SONG_ID ?? "f28289ca-aa41-45e5-b181-907c87f0b49b";
const seed = `export-${Date.now().toString(36)}`;

async function createSnapshotId() {
  try {
    const r = await fetch(`${BASE.replace(/\/$/, "")}/api/print-snapshot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        snapshot: {
          id: SONG_ID,
          title: "Export SnapshotKey Test",
          artist: "",
          rawText: "[Verse]\nC\n",
          style: {},
        },
      }),
    });
    const j = await r.json();
    if (!r.ok || !j || j.ok !== true || typeof j.id !== "string") return null;
    return j.id;
  } catch {
    return null;
  }
}

const snapshotId = (await createSnapshotId()) ?? seed;

const payload = {
  song: { id: SONG_ID, title: "Export SnapshotKey Test", artist: "" },
  rawText: "[Verse]\nC\n",
  style: {},
  paper: { kind: "A4" },
  marginsMm: { top: 12, right: 12, bottom: 12, left: 12 },
  twoColumn: false,
  includeMeta: false,
  printUrl: `/print/${SONG_ID}?paper=a4&font_size=0&two_col=0&show_meta=0&snapshot_key=${snapshotId}`,
  snapshotTraceId: `snapshot_server:${snapshotId}`,
  exportFeatureFlags: { pageRanges: false },
};

const res = await fetch(`${BASE.replace(/\/$/, "")}/api/export-pdf`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});

const ab = await res.arrayBuffer();
if (!res.ok) {
  const txt = Buffer.from(ab).toString("utf8");
  const trace = res.headers.get("X-Print-Snapshot-Id");
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      ok: false,
      status: res.status,
      body: txt.slice(0, 500),
      snapshotId,
      snapshotTraceId: payload.snapshotTraceId,
      traceHeader: trace,
      printUrl: payload.printUrl,
    }),
  );
  process.exit(1);
}

const pdf = await PDFDocument.load(ab, { ignoreEncryption: true });
const trace = res.headers.get("X-Print-Snapshot-Id");
// eslint-disable-next-line no-console
console.log(
  JSON.stringify({
    ok: true,
    status: res.status,
    bytes: ab.byteLength,
    pages: pdf.getPageCount(),
    snapshotId,
    snapshotTraceId: payload.snapshotTraceId,
    traceHeader: trace,
    printUrl: payload.printUrl,
  }),
);

