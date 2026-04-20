import { test, expect } from "vitest";
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

function readGlobalsCss(): string {
  const p = path.join(process.cwd(), "app", "globals.css");
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return "";
  }
}

/**
 * Keep overflow gates aligned with production CSS.
 * We embed the real globals.css content (best-effort) so changes to UG classes
 * cannot silently bypass these gates.
 */
function cssForUgGate(): string {
  const css = readGlobalsCss();
  if (!css) {
    // Minimal fallback: keep the invariants that prevent column overflow.
    return `
      .ug-score-root { font-size: 15px; line-height: 1.5; }
      ._22BVQ { font-size: 15px; line-height: 1.5; }
      .uwJ7i { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
      .EWlOf { break-inside: avoid; page-break-inside: avoid; }
      .CMdAe { margin: 0; break-inside: avoid; page-break-inside: avoid; }
      ._6yV4q { white-space: pre-wrap !important; word-break: keep-all; margin: 0; }
      .c2VLQ.eSJpP { font-weight: 700; }
      .sectionTitle { margin: 0; }
    `.trim();
  }
  return css;
}

test(
  "double-column must not horizontally overflow (scrollWidth gate)",
  { timeout: 30_000 },
  async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 900, height: 700 },
    });
    try {
      await page.setContent(
        `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    :root { --hair: rgba(0,0,0,.12); --muted: rgba(0,0,0,.55); }
    body { margin: 0; }
    ${cssForUgGate()}
    .frame { width: 720px; padding: 12px; border: 1px solid var(--hair); box-sizing: border-box; }
    .col { width: 100%; }
  </style>
</head>
<body>
  <div class="frame">
    <div class="ug-score-root _22BVQ uwJ7i">
      <div class="EWlOf col" id="left">
        <div class="CMdAe">
          <div>
            <div class="_6yV4q"><span class="c2VLQ eSJpP">G              Em             D                       C          G</span></div>
            <div class="_6yV4q">Almost Heaven, West Virginia, Blue Ridge Mountains, Shenandoah River.</div>
          </div>
          <div>
            <div class="_6yV4q"><span class="c2VLQ eSJpP">G                    Em                    D                           C</span></div>
            <div class="_6yV4q">Life is old there, older than the trees, younger than the mountains, growin' like a breeze.</div>
          </div>
        </div>
      </div>
      <div class="EWlOf col" id="right">
        <div class="CMdAe">
          <div>
            <div class="_6yV4q"><span class="c2VLQ eSJpP">D/F#   Em   C   G/B   Am7   Dsus4   D    G   (repeat ad lib)</span></div>
            <div class="_6yV4q">A deliberately long line to force wrapping in double column mode without spilling into the next column.</div>
          </div>
          <div class="_6yV4q sectionTitle">[Chorus]</div>
          <div>
            <div class="_6yV4q"><span class="c2VLQ eSJpP">G       D/F#   Em7   Cadd9   G/B   Am7   Dsus4   D</span></div>
            <div class="_6yV4q">Another long row that must wrap correctly under the same column width model.</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`,
        { waitUntil: "domcontentloaded" },
      );

      const worst = await page.evaluate(() => {
        const nodes = Array.from(document.querySelectorAll("#left ._6yV4q, #right ._6yV4q")) as HTMLElement[];
        let worstDelta = -Infinity;
        for (const el of nodes) {
          const delta = el.scrollWidth - el.clientWidth;
          if (delta > worstDelta) worstDelta = delta;
        }
        return worstDelta;
      });

      // allow 1px due to subpixel rounding
      expect(worst).toBeLessThanOrEqual(1);
    } finally {
      await page.close();
      await browser.close();
    }
  },
);

test(
  "single-column must not horizontally overflow (scrollWidth gate)",
  { timeout: 30_000 },
  async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 900, height: 700 },
    });
    try {
      await page.setContent(
        `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    :root { --hair: rgba(0,0,0,.12); --muted: rgba(0,0,0,.55); }
    body { margin: 0; }
    ${cssForUgGate()}
    .frame { width: 720px; padding: 12px; border: 1px solid var(--hair); box-sizing: border-box; }
    .page { width: 100%; }
  </style>
</head>
<body>
  <div class="frame">
    <div class="ug-score-root _22BVQ page">
      <div class="CMdAe">
        <div>
          <div class="_6yV4q"><span class="c2VLQ eSJpP">G                   Em                    D                           C</span></div>
          <div class="_6yV4q">Life is old there, older than the trees, younger than the mountains, growing like a breeze.</div>
        </div>
        <div>
          <div class="_6yV4q"><span class="c2VLQ eSJpP">D/F#   Em   C   G/B   Am7   Dsus4   D    G   (repeat ad lib)</span></div>
          <div class="_6yV4q">A deliberately long line to force wrapping in single column mode without spilling outside the page width.</div>
        </div>
        <div class="_6yV4q sectionTitle">[Verse]</div>
      </div>
    </div>
  </div>
</body>
</html>`,
        { waitUntil: "domcontentloaded" },
      );

      const worst = await page.evaluate(() => {
        const nodes = Array.from(document.querySelectorAll(".page ._6yV4q")) as HTMLElement[];
        let worstDelta = -Infinity;
        for (const el of nodes) {
          const delta = el.scrollWidth - el.clientWidth;
          if (delta > worstDelta) worstDelta = delta;
        }
        return worstDelta;
      });

      expect(worst).toBeLessThanOrEqual(1);
    } finally {
      await page.close();
      await browser.close();
    }
  },
);

