/**
 * Layout assertions gate for /print visual structure.
 *
 * Why:
 * - DOM/PDF page count parity is necessary but not sufficient.
 * - We also need layout-level assertions to catch regressions like:
 *   1) summary title/svg/footer center-axis drift
 *   2) horizontal overflow outside page container
 *   3) page-container internal overflow (potential split/clipping risk)
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 node scripts/print-layout-assertions-gate.mjs
 *
 * Env:
 *   BASE_URL   (default http://127.0.0.1:3000)
 *   SONG_IDS   (comma-separated). Default: baselines (6 IDs)
 *   PRINT_QUERY(optional): extra query appended to /print URL
 *   OUT_DIR    (default optimizations/print-pagination/artifacts)
 *   ALIGN_TOLERANCE_PX (default 2.0)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const EXTRA_QUERY = (process.env.PRINT_QUERY ?? "").trim().replace(/^\?/, "");
const ALIGN_TOLERANCE_PX = Number(process.env.ALIGN_TOLERANCE_PX ?? 2);
const SONG_IDS = (
  process.env.SONG_IDS ??
  [
    "ac00a2e6-474c-4fdc-ab35-bd477b7fd2f6",
    "71da3dee-1691-4440-a835-914bcc67ff3e",
    "9c610d27-fa0d-4430-8f49-efd112f0e6aa",
  ].join(",")
)
  .split(",")
  .map((x) => x.trim())
  .filter(Boolean);

const outDir = join(
  process.cwd(),
  process.env.OUT_DIR ?? join("optimizations", "print-pagination", "artifacts"),
);
mkdirSync(outDir, { recursive: true });

const now = new Date();
const yyyyMmDd = now.toISOString().slice(0, 10);
const ts = Date.now();

function buildUrl(songId) {
  const base = BASE.replace(/\/$/, "");
  const extra = EXTRA_QUERY ? `&${EXTRA_QUERY}` : "";
  return `${base}/print/${songId}?show_meta=0&_dbg=${Date.now()}${extra}`;
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.addInitScript(() => {
  try {
    const key = "print-preview-prefs:v1";
    const raw = window.localStorage.getItem(key);
    const prev = raw ? JSON.parse(raw) : {};
    const next = {
      ...prev,
      // Ensure summary cards are rendered for layout assertions coverage.
      showChordDiagrams: true,
    };
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // ignore localStorage injection failures
  }
});
/** @type {Array<any>} */
const results = [];

for (const songId of SONG_IDS) {
  const url = buildUrl(songId);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForSelector(".page-container", { timeout: 120000 });
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll("button"));
    const diagramToggle = buttons.find((btn) =>
      (btn.textContent ?? "").includes("指法图显示"),
    );
    if (!diagramToggle) return false;
    const active = diagramToggle.getAttribute("data-active") === "true";
    if (!active) {
      (diagramToggle /** @type {HTMLButtonElement} */).click();
    }
    return true;
  });
  await page.waitForTimeout(500);
  await page.waitForTimeout(900);

  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await page.waitForTimeout(80);

  const probe = await page.evaluate((alignTolerance) => {
    const pages = Array.from(document.querySelectorAll(".page-container"));
    const summaryItems = Array.from(
      document.querySelectorAll(".chord-diagram-summary-item"),
    );

    let measuredCards = 0;
    let alignFailureCount = 0;
    let maxAlignDeltaPx = 0;
    /** @type {Array<{idx:number,titleToSvg:number,footerToSvg:number}>} */
    const alignSamples = [];

    for (const [idx, item] of summaryItems.entries()) {
      const title = item.querySelector(".chord-diagram-summary-title");
      const svgHost = item.querySelector(".chord-diagram-summary-svg svg")
        ?? item.querySelector(".chord-diagram-summary-svg");
      const footer = item.querySelector(".chord-diagram-summary-footer-inner");
      if (!title || !svgHost) continue;

      const rt = title.getBoundingClientRect();
      const rs = svgHost.getBoundingClientRect();
      if (rt.width <= 0 || rs.width <= 0) continue;

      measuredCards += 1;
      const titleCx = rt.left + rt.width / 2;
      const svgCx = rs.left + rs.width / 2;
      const titleToSvg = Math.abs(titleCx - svgCx);
      let footerToSvg = null;
      const rf = footer?.getBoundingClientRect();
      if (rf && rf.width > 0) {
        const footerCx = rf.left + rf.width / 2;
        footerToSvg = Math.abs(footerCx - svgCx);
      }
      const localMax = Math.max(titleToSvg, footerToSvg ?? 0);
      maxAlignDeltaPx = Math.max(maxAlignDeltaPx, localMax);
      if (localMax > alignTolerance) {
        alignFailureCount += 1;
        if (alignSamples.length < 10) {
          alignSamples.push({
            idx,
            titleToSvg: Number(titleToSvg.toFixed(2)),
            footerToSvg:
              footerToSvg == null ? null : Number(footerToSvg.toFixed(2)),
          });
        }
      }
    }

    let horizontalOverflowCount = 0;
    let containerOverflowCount = 0;
    /** @type {Array<{page:number,type:string,delta:number}>} */
    const overflowSamples = [];

    for (const [pageIdx, pc] of pages.entries()) {
      const pr = pc.getBoundingClientRect();
      const descendants = Array.from(pc.querySelectorAll("*"));
      // Geometric overflow: any visible meaningful element extends beyond page-container bottom.
      // This is more reliable than scrollHeight in print media + zoom combos.
      let maxBottomDelta = 0;
      for (const el of descendants) {
        const cs = window.getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        const tag = el.tagName;
        if (tag === "SCRIPT" || tag === "STYLE") continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const overflowLeft = Math.max(0, pr.left - r.left);
        const overflowRight = Math.max(0, r.right - pr.right);
        const overflow = Math.max(overflowLeft, overflowRight);
        if (overflow > 1) {
          horizontalOverflowCount += 1;
          if (overflowSamples.length < 10) {
            overflowSamples.push({
              page: pageIdx,
              type: "horizontal-overflow",
              delta: Number(overflow.toFixed(2)),
            });
          }
        }
        maxBottomDelta = Math.max(maxBottomDelta, r.bottom - pr.bottom);
      }

      if (maxBottomDelta > 1) {
        containerOverflowCount += 1;
        if (overflowSamples.length < 10) {
          overflowSamples.push({
            page: pageIdx,
            type: "container-bottom-overflow",
            delta: Number(maxBottomDelta.toFixed(2)),
          });
        }
      }
    }

    return {
      domPages: pages.length,
      measuredCards,
      alignFailureCount,
      maxAlignDeltaPx: Number(maxAlignDeltaPx.toFixed(2)),
      alignSamples,
      horizontalOverflowCount,
      containerOverflowCount,
      overflowSamples,
    };
  }, ALIGN_TOLERANCE_PX);

  const rec = {
    songId,
    url,
    alignTolerancePx: ALIGN_TOLERANCE_PX,
    ...probe,
    coverageGap: probe.measuredCards === 0,
    suspicious:
      probe.alignFailureCount > 0 ||
      probe.horizontalOverflowCount > 0 ||
      probe.containerOverflowCount > 0,
    timestamp: Date.now(),
  };
  results.push(rec);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(rec));
}

await browser.close();

const suspicious = results.filter((r) => r.suspicious);
const coverageGaps = results.filter((r) => r.coverageGap);
const outJson = join(outDir, `${yyyyMmDd}-gate-layout-assertions-${ts}.json`);
const outMd = join(outDir, `${yyyyMmDd}-gate-layout-assertions-${ts}.md`);

writeFileSync(
  outJson,
  JSON.stringify(
    {
      baseUrl: BASE,
      printQuery: EXTRA_QUERY,
      alignTolerancePx: ALIGN_TOLERANCE_PX,
      suspiciousCount: suspicious.length,
      coverageGapCount: coverageGaps.length,
      results,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

let md = "";
md += `# ${yyyyMmDd} | Gate | Layout assertions\n\n`;
md += `- BASE_URL: \`${BASE}\`\n`;
md += `- PRINT_QUERY: \`${EXTRA_QUERY}\`\n`;
md += `- ALIGN_TOLERANCE_PX: \`${ALIGN_TOLERANCE_PX}\`\n`;
md += `- 输入 songs: **${SONG_IDS.length}**\n`;
md += `- 可疑条目: **${suspicious.length}**\n`;
md += `- 结构断言覆盖不足（无可测 summary card）: **${coverageGaps.length}**\n`;
md += `- JSON: \`${outJson.replaceAll("\\\\", "/")}\`\n\n`;
md += `## 明细\n\n`;
md += `| songId | pages | cards | alignFail | maxAlignΔ(px) | horizOverflow | containerOverflow | suspicious | coverageGap |\n`;
md += `|---|---:|---:|---:|---:|---:|---:|---:|---:|\n`;
for (const r of results) {
  md += `| \`${r.songId}\` | ${r.domPages} | ${r.measuredCards} | ${r.alignFailureCount} | ${r.maxAlignDeltaPx.toFixed(
    2,
  )} | ${r.horizontalOverflowCount} | ${r.containerOverflowCount} | ${r.suspicious ? "1" : "0"} | ${
    r.coverageGap ? "1" : "0"
  } |\n`;
}
md += `\n`;
if (suspicious.length) {
  md += `## 可疑样本（截断展示）\n\n`;
  for (const r of suspicious) {
    md += `- \`${r.songId}\`: alignFail=${r.alignFailureCount}, horizOverflow=${r.horizontalOverflowCount}, containerOverflow=${r.containerOverflowCount}\n`;
  }
}

if (coverageGaps.length) {
  md += `\n## 覆盖不足样本（仅提示，不计入失败）\n\n`;
  for (const r of coverageGaps) {
    md += `- \`${r.songId}\`: measuredCards=0，建议补充含 summary 指法图区的基准 songId\n`;
  }
}
writeFileSync(outMd, md, "utf8");

// eslint-disable-next-line no-console
console.log(JSON.stringify({ ok: true, outMd, outJson, suspicious: suspicious.length }));

