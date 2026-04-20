import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.VQA_BASE_URL || "http://localhost:3001";
const prefix = process.env.VQA_PREFIX || "capture";
const outDir = path.resolve("artifacts", "visual-qa");

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1680, height: 1080 } });
const page = await context.newPage();

const consoleLines = [];
const failedRequests = [];
page.on("console", (msg) => {
  if (msg.type() === "error" || msg.type() === "warning") {
    consoleLines.push(`[${msg.type()}] ${msg.text()}`);
  }
});
page.on("response", (res) => {
  if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
});

await page.goto(`${baseUrl}/diagram-lab`, { waitUntil: "networkidle", timeout: 60000 });
await page.screenshot({
  path: path.join(outDir, `${prefix}-diagram-lab.png`),
  fullPage: true,
});

const printLink = page.locator('a:has-text("打开打印预览")').first();
if ((await printLink.count()) > 0) {
  const [printPage] = await Promise.all([context.waitForEvent("page"), printLink.click()]);
  await printPage.waitForLoadState("networkidle");
  await printPage.screenshot({
    path: path.join(outDir, `${prefix}-print-page.png`),
    fullPage: true,
  });
  await printPage.close();
}

const report = {
  baseUrl,
  prefix,
  consoleLines,
  failedRequests,
  generatedAt: new Date().toISOString(),
};

await writeFile(
  path.join(outDir, `${prefix}-report.json`),
  JSON.stringify(report, null, 2),
  "utf8",
);

await browser.close();
console.log(JSON.stringify(report, null, 2));
