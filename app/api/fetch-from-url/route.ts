import { NextResponse } from "next/server";
import { withExportPage } from "@/lib/export/playwrightBrowserPool";
import { extractUgHtmlMeta } from "@/lib/parser/ugHtmlMeta";
import {
  assertUsableTabText,
  getDomain,
  isUgDomain,
  parseTabFromHtml,
  type FetchMode,
} from "@/lib/server/fetchTabShared";
import {
  ugSimulateFromUrlPost,
  warmupUgHeadless,
} from "@/lib/server/ugSimulateFetch";
import {
  tmpRawDumpBucketBaseDirAbs,
  tmpRawDumpSave,
} from "@/lib/server/tmpRawDump";

export const runtime = "nodejs";

type FetchRequest = {
  url?: unknown;
  mode?: unknown;
  apiToken?: unknown;
  tmpDumpEnabled?: unknown;
  tmpRetentionDays?: unknown;
};

function badRequest(message: string, details?: unknown) {
  return NextResponse.json(
    { status: "error", message, details },
    { status: 400 },
  );
}

function parseMode(raw: unknown): FetchMode {
  return raw === "simulate" ? "simulate" : "api";
}

function parseUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

function parseTmpDumpEnabled(raw: unknown): boolean {
  if (raw === true) return true;
  if (typeof raw === "string") {
    const s = raw.trim().toLowerCase();
    return s === "true" || s === "1" || s === "yes";
  }
  return false;
}

function parseTmpRetentionDays(raw: unknown): number {
  const fallback = 14;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.max(0, Math.floor(raw));
  }
  if (typeof raw === "string") {
    const n = Number.parseInt(raw, 10);
    if (Number.isFinite(n)) return Math.max(0, Math.floor(n));
  }
  return fallback;
}

async function htmlToVisibleText(html: string): Promise<string> {
  return withExportPage(async (page) => {
    await page.setContent(html, { waitUntil: "domcontentloaded" });
    return page.evaluate(() => {
      const body = document.body;
      return (body?.innerText ?? "").trim();
    });
  });
}

async function fetchByApi(
  url: string,
  apiToken: string,
): Promise<{ data: string; pageHtml: string; pageMeta: ReturnType<typeof extractUgHtmlMeta> }> {
  const token = apiToken.trim();
  if (!token) {
    throw new Error("请先在设置里配置抓取 API Token。");
  }
  const encodedUrl = encodeURIComponent(url);
  const scrapeDoUrl = `http://api.scrape.do/?token=${encodeURIComponent(token)}&url=${encodedUrl}&render=true`;
  const resp = await fetch(scrapeDoUrl, {
    method: "GET",
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    cache: "no-store",
  });
  if (!resp.ok) {
    throw new Error(`上游返回 HTTP ${resp.status}`);
  }
  const html = await resp.text();
  const text = parseTabFromHtml(html);
  return {
    data: assertUsableTabText(text, "api"),
    pageHtml: html,
    pageMeta: extractUgHtmlMeta(html),
  };
}

async function fetchBySimulateNonUg(
  url: string,
): Promise<{
  data: string;
  pageHtml: string;
  pageMeta: ReturnType<typeof extractUgHtmlMeta>;
}> {
  return withExportPage(async (page) => {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    const html = await page.content();
    let text: string;
    try {
      text = parseTabFromHtml(html);
    } catch {
      text = await htmlToVisibleText(html);
    }
    return {
      data: assertUsableTabText(text, "simulate"),
      pageHtml: html,
      pageMeta: extractUgHtmlMeta(html),
    };
  });
}

export async function POST(req: Request) {
  let raw: FetchRequest;
  try {
    raw = (await req.json()) as FetchRequest;
  } catch (e) {
    return badRequest("请求体必须是 JSON。", String(e));
  }

  const url = parseUrl(raw.url);
  if (!url) return badRequest("url 无效，必须是 http/https 地址。");
  const mode = parseMode(raw.mode);
  const apiToken = typeof raw.apiToken === "string" ? raw.apiToken : "";
  const tmpDumpEnabled = parseTmpDumpEnabled(raw.tmpDumpEnabled);
  const tmpRetentionDays = parseTmpRetentionDays(raw.tmpRetentionDays);

  if (mode === "simulate" && isUgDomain(url)) {
    try {
      await warmupUgHeadless();
      const ug = await ugSimulateFromUrlPost(url, {
        enabled: tmpDumpEnabled,
        retentionDays: tmpRetentionDays,
      });
      if (ug.kind === "success") {
        if (tmpDumpEnabled) {
          try {
            await tmpRawDumpSave({
              url,
              mode,
              rawText: ug.pageHtml,
              retentionDays: tmpRetentionDays,
            }, { baseDirAbs: tmpRawDumpBucketBaseDirAbs(mode) });
          } catch (e) {
            // tmp dump failure must not block main flow.
            console.warn(
              "[tmpRawDump] save failed (ug simulate success):",
              e instanceof Error ? e.message : String(e),
            );
          }
        }
        return NextResponse.json({
          status: "success",
          data: ug.data,
          meta: { ...ug.meta, domain: getDomain(url) },
        });
      }
      if (ug.kind === "poll") {
        return NextResponse.json({
          ...ug.body,
          needsPoll: true,
        });
      }
      return NextResponse.json(
        {
          status: "error",
          message: ug.message,
          meta: ug.meta ?? {},
        },
        { status: ug.httpStatus ?? 200 },
      );
    } catch (e) {
      return NextResponse.json(
        {
          status: "error",
          message: e instanceof Error ? e.message : "UG 模拟抓取失败",
          meta: { source: "simulate_ug" },
        },
        { status: 500 },
      );
    }
  }

  try {
    const result =
      mode === "simulate" ? await fetchBySimulateNonUg(url) : await fetchByApi(url, apiToken);
    const data = result.data;
    const pageHtml = result.pageHtml;
    const pageMeta = "pageMeta" in result ? result.pageMeta : {};

    if (tmpDumpEnabled) {
      try {
        await tmpRawDumpSave({
          url,
          mode,
          rawText: pageHtml,
          retentionDays: tmpRetentionDays,
        }, { baseDirAbs: tmpRawDumpBucketBaseDirAbs(mode) });
      } catch (e) {
        console.warn(
          "[tmpRawDump] save failed (non-ug):",
          e instanceof Error ? e.message : String(e),
        );
      }
    }
    return NextResponse.json({
      status: "success",
      data,
      meta: {
        source: mode === "simulate" ? "simulate_playwright" : "api_native_fetch",
        ...pageMeta,
      },
    });
  } catch (e) {
    return NextResponse.json(
      {
        status: "error",
        message: e instanceof Error ? e.message : "抓取失败",
        meta: {
          source: mode === "simulate" ? "simulate_playwright" : "api_native_fetch",
        },
      },
      { status: 500 },
    );
  }
}
