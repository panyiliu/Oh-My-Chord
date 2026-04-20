import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const baseUrl = "http://localhost:3000";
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
  const status = res.status();
  if (status >= 400) {
    failedRequests.push(`${status} ${res.url()}`);
  }
});

const steps = [];

async function shot(name, note) {
  const file = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  steps.push({ name, note, file });
}

function numberInputByLabel(labelText) {
  return page.locator(`label:has-text("${labelText}") input[type="number"]`).first();
}

await page.goto(`${baseUrl}/diagram-lab`, { waitUntil: "networkidle" });
await shot("01-initial-diagram-lab", "初始页面");

const titleGapInput = numberInputByLabel("和弦名与图间距(px)");
await titleGapInput.fill("0");
await titleGapInput.blur();
await page.waitForTimeout(300);
await shot("02-title-gap-0", "和弦名与图间距调为 0");

const fretLabelInput = page
  .locator('section:has(h3:has-text("把位与标记")) label:has-text("把位字号") input[type="number"]')
  .first();
await fretLabelInput.fill("35");
await fretLabelInput.blur();
await page.waitForTimeout(300);
await shot("03-fret-label-35", "把位字号=35");

await fretLabelInput.fill("72");
await fretLabelInput.blur();
await page.waitForTimeout(300);
await shot("04-fret-label-72", "把位字号=72");

const titleSizeInput = page
  .locator('section:has(h3:has-text("标题与文本")) label:has-text("标题字号") input[type="number"]')
  .first();
await titleSizeInput.fill("72");
await titleSizeInput.blur();
await page.waitForTimeout(300);
await shot("05-title-size-72", "标题字号放大到 72");

await titleSizeInput.fill("48");
await titleSizeInput.blur();
await page.waitForTimeout(300);
await shot("06-title-size-back-48", "标题字号回调到 48");

const printLink = page.locator('a:has-text("打开打印预览")').first();
if ((await printLink.count()) > 0) {
  const [printPage] = await Promise.all([
    context.waitForEvent("page"),
    printLink.click(),
  ]);
  await printPage.waitForLoadState("networkidle");
  const printFile = path.join(outDir, "07-print-page.png");
  await printPage.screenshot({ path: printFile, fullPage: true });
  steps.push({ name: "07-print-page", note: "打印预览页面", file: printFile });
  await printPage.close();
}

const report = {
  baseUrl,
  steps,
  consoleLines,
  failedRequests,
  generatedAt: new Date().toISOString(),
};
await writeFile(
  path.join(outDir, "visual-qa-report.json"),
  JSON.stringify(report, null, 2),
  "utf8",
);

await browser.close();
console.log(JSON.stringify(report, null, 2));
