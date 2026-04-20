import { chromium, type Browser } from "playwright";
import type { LaunchOptions } from "playwright";

declare global {
  var __chordstudio_export_browser__: Promise<Browser> | undefined;
}

function getGlobalBrowserPromise(): Promise<Browser> | undefined {
  return globalThis.__chordstudio_export_browser__;
}

function setGlobalBrowserPromise(p: Promise<Browser>): void {
  globalThis.__chordstudio_export_browser__ = p;
}

export async function getExportBrowser(): Promise<Browser> {
  const existing = getGlobalBrowserPromise();
  if (existing) return existing;

  const launchOptions: LaunchOptions = {
    headless: true,
    // 在 CI/容器中通常需要；本地 Windows 也可正常工作
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  };
  const p = chromium
    .launch({
      ...launchOptions,
      // 优先使用本机 Chrome，尽量与用户浏览器字体度量保持一致
      channel: "chrome",
    })
    .catch(() => chromium.launch(launchOptions));
  setGlobalBrowserPromise(p);
  return p;
}

export async function withExportPage<T>(
  fn: (page: import("playwright").Page) => Promise<T>,
): Promise<T> {
  const browser = await getExportBrowser();
  const context = await browser.newContext({
    // 与客户端一致：背景色、阴影等需输出时必须打开
    colorScheme: "light",
    locale: "zh-CN",
  });
  const page = await context.newPage();
  try {
    return await fn(page);
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

