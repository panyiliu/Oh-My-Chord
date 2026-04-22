/**
 * Playwright: /print diagnostics — DOM, print CSS breaks, raw PDF page count (no pageRanges).
 * Writes NDJSON to ./debug-a2da1b.log
 * Usage: BASE_URL=http://127.0.0.1:3001 node scripts/debug-print-automation.mjs
 */
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { chromium } from "playwright";

const LOG = join(process.cwd(), "debug-a2da1b.log");
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const EXTRA_QUERY = process.env.PRINT_QUERY ?? "";
const songId =
  process.env.SONG_ID ?? "f28289ca-aa41-45e5-b181-907c87f0b49b";

function logLine(obj) {
  appendFileSync(LOG, `${JSON.stringify(obj)}\n`, "utf8");
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const extraQuery = EXTRA_QUERY.trim().replace(/^\?/, "");
const url = `${BASE.replace(/\/$/, "")}/print/${songId}?show_meta=0&_dbg=${Date.now()}${
  extraQuery ? `&${extraQuery}` : ""
}`;
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForSelector(".page-container", { timeout: 120000 });
await page.waitForTimeout(1200);

const domProbe = await page.evaluate(() => {
  const root = document.querySelector(".ug-score-root");
  if (!root) return { error: "no .ug-score-root" };
  const modelPagesAttr = Number(
    (/** @type {HTMLElement} */ (root)).getAttribute("data-page-count") ?? "0",
  );
  const nodes = Array.from(root.childNodes).map((n, i) => ({
    i,
    type: n.nodeType,
    name: n.nodeName,
    textSample:
      n.nodeType === 3
        ? JSON.stringify(String(n.textContent ?? "").slice(0, 24))
        : null,
    className: n.nodeType === 1 ? (/** @type {Element} */ (n)).className : null,
  }));
  const pcs = Array.from(root.querySelectorAll(":scope > .page-container"));
  const lastPc = pcs[pcs.length - 1] ?? null;
  return {
    modelPages:
      Number.isFinite(modelPagesAttr) && modelPagesAttr > 0 ? modelPagesAttr : null,
    pageContainerCount: pcs.length,
    childNodeCount: root.childNodes.length,
    nodes,
    lastPcIsLastChild: lastPc ? lastPc === root.lastChild : null,
    lastPcIsLastElementChild: lastPc ? lastPc === root.lastElementChild : null,
    lastChildType: root.lastChild?.nodeType ?? null,
    lastChildName: root.lastChild?.nodeName ?? null,
  };
});

await page.emulateMedia({ media: "print" });
/** 与真实「打印预览」一致：触发 beforeprint，使 SongPrintShell 内联 zoom 生效后再量版式 */
await page.evaluate(() => {
  window.dispatchEvent(new Event("beforeprint"));
});
await page.waitForTimeout(80);
const beforePrintProbe = await page.evaluate(() => {
  const ug = document.querySelector(
    ".chord-studio-print-route .ug-score-root",
  );
  if (!ug) return { error: "no ug under print route" };
  const cs = window.getComputedStyle(ug);
  return {
    computedZoom: cs.zoom,
    inlineStyleZoom: ug.getAttribute("style")?.includes("zoom")
      ? (/** @type {HTMLElement} */ (ug)).style.zoom
      : "",
  };
});
const breakProbe = await page.evaluate(() => {
  const pcs = Array.from(document.querySelectorAll(".page-container"));
  return pcs.map((el, idx) => {
    const cs = window.getComputedStyle(el);
    return {
      idx,
      pageBreakAfter: cs.pageBreakAfter,
      breakAfter: cs.breakAfter,
    };
  });
});

const breakAlways = await page.evaluate(() => {
  const out = [];
  for (const el of Array.from(document.querySelectorAll("*"))) {
    const cs = window.getComputedStyle(el);
    if (cs.pageBreakAfter === "always" || cs.breakAfter === "page") {
      out.push({
        tag: el.tagName,
        id: el.id || undefined,
        className: (el.className && String(el.className).slice(0, 120)) || undefined,
        pageBreakAfter: cs.pageBreakAfter,
        breakAfter: cs.breakAfter,
      });
    }
  }
  return out.slice(0, 40);
});

const scoreMetrics = await page.evaluate(() => {
  const sc = document.querySelector("#score-container");
  const mm297 = (297 * 96) / 25.4;
  const h = sc?.scrollHeight ?? 0;
  const ug = document.querySelector(".chord-studio-print-route .ug-score-root");
  const csUg = ug ? window.getComputedStyle(ug) : null;
  const dyn = document.getElementById("chord-studio-dynamic-print-page");
  const pcs = Array.from(document.querySelectorAll(".page-container"));
  const pcHeights = pcs.map((el) => ({
    sh: el.scrollHeight,
    ch: el.clientHeight,
    oh: el.offsetHeight,
    overflow: window.getComputedStyle(el).overflow,
  }));
  return {
    scoreScrollHeight: h,
    twoSheetsPx: 2 * mm297,
    ratioToTwoSheets: h / (2 * mm297),
    ugZoom: csUg?.zoom ?? "",
    dynamicPrintPageStyle: dyn?.textContent?.trim() ?? null,
    pageContainerMetrics: pcHeights,
  };
});

const pdfPreferBuf = await page.pdf({
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: false,
  margin: { top: "0", right: "0", bottom: "0", left: "0" },
});
const pdfA4Buf = await page.pdf({
  format: "A4",
  printBackground: true,
  preferCSSPageSize: false,
  displayHeaderFooter: false,
  margin: { top: "0", right: "0", bottom: "0", left: "0" },
});
let pdfNumPagesPrefer = -1;
let pdfNumPagesA4 = -1;
try {
  pdfNumPagesPrefer = (
    await PDFDocument.load(pdfPreferBuf, { ignoreEncryption: true })
  ).getPageCount();
  pdfNumPagesA4 = (
    await PDFDocument.load(pdfA4Buf, { ignoreEncryption: true })
  ).getPageCount();
} catch {
  /* */
}

logLine({
  sessionId: "a2da1b",
  hypothesisId: "H_pdf_vs_dom",
  location: "debug-print-automation.mjs",
  message: "dom + break + pdf pages (preferCSS vs A4)",
  data: {
    url,
    beforePrintProbe,
    domProbe,
    breakProbe,
    breakAlwaysCount: breakAlways.length,
    breakAlwaysSample: breakAlways,
    pdfNumPagesPrefer,
    pdfNumPagesA4,
    scoreMetrics,
    domPageContainers: domProbe.pageContainerCount ?? null,
  },
  timestamp: Date.now(),
});

// eslint-disable-next-line no-console
console.log(
  JSON.stringify({
    url,
    wrote: LOG,
    modelPages: domProbe.modelPages ?? null,
    domPageContainers: domProbe.pageContainerCount,
    beforePrintProbe,
    pdfNumPagesPrefer,
    pdfNumPagesA4,
    scoreMetrics,
    breakAlwaysCount: breakAlways.length,
  }),
);
await browser.close();
