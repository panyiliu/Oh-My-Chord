/**
 * Tail blank gate (heuristic) for /print pagination.
 *
 * What it checks:
 * - DOM page containers count
 * - PDF page count (page.pdf + pdf-lib)
 * - Last DOM page "content coverage" metrics under print media:
 *   - contentAreaRatio: sum of visible descendant rect areas / page area
 *   - contentMaxYRatio: max(bottom) of visible descendant rects / page height
 *
 * This is not a pixel-perfect blank-page detector, but it is stable and
 * cheap enough to run on every key change as a regression gate.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 node scripts/print-tail-blank-gate.mjs
 *
 * Env:
 *   BASE_URL (default http://127.0.0.1:3000)
 *   SONG_IDS (comma-separated). Default: baselines (6 IDs)
 *   PRINT_QUERY (optional): extra query appended to /print URL
 *   OUT_DIR (default optimizations/print-pagination/artifacts)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const EXTRA_QUERY = (process.env.PRINT_QUERY ?? "").trim().replace(/^\?/, "");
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

const now = new Date();
const yyyyMmDd = now.toISOString().slice(0, 10);
const ts = Date.now();
const screenshotDir = join(outDir, `tail-blank-shots-${ts}`);

mkdirSync(outDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });

function buildUrl(songId) {
  const base = BASE.replace(/\/$/, "");
  const extra = EXTRA_QUERY ? `&${EXTRA_QUERY}` : "";
  return `${base}/print/${songId}?show_meta=0&_dbg=${Date.now()}${extra}`;
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

/** @type {Array<any>} */
const results = [];

for (const songId of SONG_IDS) {
  const url = buildUrl(songId);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForSelector(".page-container", { timeout: 120000 });
  await page.waitForTimeout(900);

  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => {
    window.dispatchEvent(new Event("beforeprint"));
  });
  await page.waitForTimeout(80);

  const domAndCoverage = await page.evaluate(() => {
    const pcs = Array.from(document.querySelectorAll(".page-container"));
    const domPages = pcs.length;
    const last = pcs[pcs.length - 1] ?? null;
    if (!last) return { domPages, lastPage: null };

    const r0 = last.getBoundingClientRect();
    const pageW = Math.max(1, r0.width);
    const pageH = Math.max(1, r0.height);
    const pageArea = pageW * pageH;

    // Collect "meaningful" elements: non-empty text, or media/svg elements.
    const candidates = Array.from(last.querySelectorAll("*")).filter((el) => {
      const tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE") return false;
      if (tag === "SVG" || tag === "IMG" || tag === "CANVAS") return true;
      const txt = (el.textContent ?? "").trim();
      return txt.length > 0;
    });

    let sumArea = 0;
    let maxBottom = 0;
    let considered = 0;

    for (const el of candidates) {
      const cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      // Ignore 0-sized / fully outside page rect.
      if (r.width <= 0 || r.height <= 0) continue;
      const left = Math.max(r.left, r0.left);
      const right = Math.min(r.right, r0.right);
      const top = Math.max(r.top, r0.top);
      const bottom = Math.min(r.bottom, r0.bottom);
      const w = Math.max(0, right - left);
      const h = Math.max(0, bottom - top);
      if (w <= 0 || h <= 0) continue;

      considered += 1;
      sumArea += w * h;
      maxBottom = Math.max(maxBottom, bottom - r0.top);
    }

    const rawAreaRatio = sumArea / pageArea;
    const areaRatio = Math.max(0, Math.min(1, rawAreaRatio));
    const maxYRatio = Math.max(0, Math.min(1, maxBottom / pageH));

    return {
      domPages,
      lastPage: {
        pageW,
        pageH,
        considered,
        contentAreaRatio: areaRatio,
        contentAreaRatioRaw: rawAreaRatio,
        contentMaxYRatio: maxYRatio,
      },
    };
  });

  const pageCount = await page.evaluate(
    () => document.querySelectorAll(".page-container").length,
  );

  const pdfBuf = await page.pdf({
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
  const pdf = await PDFDocument.load(pdfBuf, { ignoreEncryption: true });
  const pdfPages = pdf.getPageCount();

  const record = {
    songId,
    url,
    domPages: domAndCoverage.domPages,
    pdfPages,
    deltaPdfMinusDom: pdfPages - domAndCoverage.domPages,
    lastPage: domAndCoverage.lastPage,
    lastPageScreenshot: null,
    printQuery: EXTRA_QUERY,
    timestamp: Date.now(),
  };

  if (pageCount > 0) {
    const safeSongId = songId.replace(/[^a-zA-Z0-9-_]/g, "_");
    const shotPath = join(screenshotDir, `${safeSongId}-last-page.png`);
    const lastLocator = page.locator(".page-container").nth(pageCount - 1);
    await lastLocator.scrollIntoViewIfNeeded();
    await lastLocator.screenshot({ path: shotPath });
    record.lastPageScreenshot = shotPath;
  }
  results.push(record);

  // eslint-disable-next-line no-console
  console.log(JSON.stringify(record));
}

await browser.close();

const outJson = join(outDir, `${yyyyMmDd}-gate-tail-blank-${ts}.json`);
writeFileSync(
  outJson,
  JSON.stringify({ baseUrl: BASE, screenshotDir, results }, null, 2) + "\n",
);

const suspicious = results.filter((r) => {
  if (r.deltaPdfMinusDom > 0) return true; // pdf has extra pages
  const lp = r.lastPage;
  if (!lp) return false;
  // Heuristic: last page has extremely little content (area) AND very low maxY.
  return r.domPages > 1 && lp.contentMaxYRatio < 0.15;
});

let md = "";
md += `# ${yyyyMmDd} | Gate | Tail blank (heuristic)\n\n`;
md += `- BASE_URL: \`${BASE}\`\n`;
md += `- PRINT_QUERY: \`${EXTRA_QUERY}\`\n`;
md += `- 输入 songs: **${SONG_IDS.length}**\n`;
md += `- 可疑条目: **${suspicious.length}**\n`;
md += `- JSON: \`${outJson.replaceAll("\\\\", "/")}\`\n\n`;
md += `- Last-page screenshots: \`${screenshotDir.replaceAll("\\\\", "/")}\`\n\n`;

md += `## 明细\n\n`;
md += `| songId | dom | pdf | pdf-dom | areaRatio(last) | maxYRatio(last) | considered | screenshot |\n`;
md += `|---|---:|---:|---:|---:|---:|---:|---|\n`;
for (const r of results) {
  const lp = r.lastPage;
  md +=
    `| \`${r.songId}\` | ${r.domPages} | ${r.pdfPages} | ${r.deltaPdfMinusDom} | ${
      lp ? lp.contentAreaRatio.toFixed(4) : ""
    } | ${lp ? lp.contentMaxYRatio.toFixed(4) : ""} | ${lp ? lp.considered : ""} | ${
      r.lastPageScreenshot
        ? "`" + r.lastPageScreenshot.replaceAll("\\\\", "/") + "`"
        : ""
    } |\n`;
}
md += `\n`;

if (suspicious.length) {
  md += `## 可疑条目（需要人工/进一步像素门禁确认）\n\n`;
  for (const r of suspicious) {
    md += `- \`${r.songId}\`: dom=${r.domPages}, pdf=${r.pdfPages}, pdf-dom=${r.deltaPdfMinusDom}\n`;
  }
  md += `\n`;
}

const outMd = join(outDir, `${yyyyMmDd}-gate-tail-blank-${ts}.md`);
writeFileSync(outMd, md, "utf8");

// eslint-disable-next-line no-console
console.log(JSON.stringify({ ok: true, outMd, outJson, suspicious: suspicious.length }));

