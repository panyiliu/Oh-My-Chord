/**
 * Print pagination regression gate.
 *
 * It parses an NDJSON matrix log (like debug-print-stage3-matrix.log) and
 * generates a compact Markdown summary highlighting DOM vs PDF mismatches.
 *
 * Usage:
 *   node scripts/print-pagination-gate.mjs
 *
 * Env:
 *   GATE_LOG_PATH (optional): NDJSON input. Default: ./debug-print-stage3-matrix.log
 *   GATE_OUT_DIR  (optional): output dir. Default: ./optimizations/print-pagination/artifacts
 *   GATE_TAG      (optional): filename tag. Default: "gate-dom-vs-pdf"
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const inPath = process.env.GATE_LOG_PATH
  ? join(process.cwd(), process.env.GATE_LOG_PATH)
  : join(process.cwd(), "debug-print-stage3-matrix.log");

const outDir = process.env.GATE_OUT_DIR
  ? join(process.cwd(), process.env.GATE_OUT_DIR)
  : join(process.cwd(), "optimizations", "print-pagination", "artifacts");

const tag = process.env.GATE_TAG ?? "gate-dom-vs-pdf";
const now = new Date();
const yyyyMmDd = now.toISOString().slice(0, 10);
const ts = Date.now();

function parseNdjson(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    try {
      out.push(JSON.parse(t));
    } catch {
      // ignore bad line
    }
  }
  return out;
}

function pickCounts(rec) {
  const p = rec?.parsed;
  if (!p) return null;
  const model = typeof p.modelPages === "number" ? p.modelPages : null;
  const dom = typeof p.domPageContainers === "number" ? p.domPageContainers : null;
  const pdf =
    typeof p.pdfNumPagesPrefer === "number" ? p.pdfNumPagesPrefer : null;
  if (model === null || dom === null || pdf === null) return null;
  return { model, dom, pdf };
}

const raw = readFileSync(inPath, "utf8");
const rows = parseNdjson(raw).filter((x) => x && typeof x === "object");

// Keep latest record per (scenario, songId) to avoid multiple runs mixing.
const latest = new Map();
for (const r of rows) {
  const scenario = r.scenario ?? "unknown";
  const songId = r.songId ?? "unknown";
  const key = `${scenario}::${songId}`;
  const t = typeof r.timestamp === "number" ? r.timestamp : 0;
  const prev = latest.get(key);
  const pt = typeof prev?.timestamp === "number" ? prev.timestamp : -1;
  if (!prev || t >= pt) latest.set(key, r);
}

const byScenario = new Map();
for (const r of latest.values()) {
  const scenario = r.scenario ?? "unknown";
  const songId = r.songId ?? "unknown";
  const ok = Boolean(r.ok);
  const counts = pickCounts(r);
  const model = counts?.model ?? null;
  const dom = counts?.dom ?? null;
  const pdf = counts?.pdf ?? null;
  const modelVsDomDelta =
    model !== null && dom !== null ? Number(dom) - Number(model) : null;
  const modelVsPdfDelta =
    model !== null && pdf !== null ? Number(pdf) - Number(model) : null;
  const entry = { songId, ok, model, dom, pdf, modelVsDomDelta, modelVsPdfDelta };
  const arr = byScenario.get(scenario) ?? [];
  arr.push(entry);
  byScenario.set(scenario, arr);
}

for (const arr of byScenario.values()) {
  arr.sort((a, b) => (a.songId < b.songId ? -1 : 1));
}

const scenarios = Array.from(byScenario.keys()).sort();
const summary = {
  input: inPath,
  totalRecords: latest.size,
  scenarios,
  mismatchCount: 0,
};

function mdEscape(s) {
  return String(s).replace(/\|/g, "\\|");
}

let md = "";
md += `# ${yyyyMmDd} | Print Pagination Gate | Model vs DOM vs PDF\n\n`;
md += "- 输入：`" + inPath.replaceAll("\\\\", "/") + "`\n";
md += `- 记录数（去重后）：**${latest.size}**\n`;
md += "- 生成时间：`" + now.toISOString() + "`\n\n";

md += `## 判定口径\n\n`;
md += "- **Pass**：每条记录都有 `modelPages` / `domPageContainers` / `pdfNumPagesPrefer`，且三者相等\n";
md += "- **Warn/Fail**：缺字段、脚本失败（ok=false）或任意两者不相等\n\n";

for (const scenario of scenarios) {
  const arr = byScenario.get(scenario) ?? [];
  const mismatches = arr.filter(
    (x) =>
      !x.ok ||
      x.model === null ||
      x.dom === null ||
      x.pdf === null ||
      x.modelVsDomDelta !== 0 ||
      x.modelVsPdfDelta !== 0,
  );
  summary.mismatchCount += mismatches.length;

  md += "## 场景：`" + mdEscape(scenario) + "`\n\n";
  md += `- 总数：**${arr.length}**\n`;
  md += `- 不一致/失败：**${mismatches.length}**\n\n`;
  md += `| songId | ok | model | dom | pdf | dom-model | pdf-model |\n`;
  md += `|---|---:|---:|---:|---:|---:|---:|\n`;
  for (const r of arr) {
    md +=
      "| `" +
      mdEscape(r.songId) +
      "` | " +
      (r.ok ? "1" : "0") +
      " | " +
      (r.model ?? "") +
      " | " +
      (r.dom ?? "") +
      " | " +
      (r.pdf ?? "") +
      " | " +
      (r.modelVsDomDelta ?? "") +
      " | " +
      (r.modelVsPdfDelta ?? "") +
      " |\n";
  }
  md += `\n`;
}

mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, `${yyyyMmDd}-${tag}-${ts}.md`);
const outJsonPath = join(outDir, `${yyyyMmDd}-${tag}-${ts}.json`);
writeFileSync(outPath, md, "utf8");
writeFileSync(outJsonPath, JSON.stringify(summary, null, 2) + "\n", "utf8");

// eslint-disable-next-line no-console
console.log(JSON.stringify({ ok: true, outPath, outJsonPath, summary }));

