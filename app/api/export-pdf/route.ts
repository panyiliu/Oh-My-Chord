import { NextResponse } from "next/server";
import type { Page } from "playwright";
import { defaultStyleConfig } from "@/lib/types";
import type {
  ExportPdfErrorResponse,
  ExportPdfRequest,
} from "@/lib/export/professionalPdfTypes";
import { withExportPage } from "@/lib/export/playwrightBrowserPool";

export const runtime = "nodejs";

// Keep this generous to avoid rejecting legitimate large snapshots.
const MAX_PRINT_URL_LENGTH = 20000;
const MAX_RAW_TEXT_LENGTH = 300_000;
const MAX_TITLE_LENGTH = 200;
const MAX_ARTIST_LENGTH = 200;
const MAX_SNAPSHOT_TRACE_ID_LENGTH = 200;
const MAX_SNAPSHOT_PRINT_PREFS_LENGTH = 50_000;
const PRINT_SNAPSHOT_STORAGE_PREFIX = "print-snapshot:v2:";

function parseEnvBoolean(raw: string | undefined, defaultValue: boolean): boolean {
  if (!raw) return defaultValue;
  const v = raw.trim().toLowerCase();
  if (v === "1" || v === "true" || v === "on" || v === "yes") return true;
  if (v === "0" || v === "false" || v === "off" || v === "no") return false;
  return defaultValue;
}

function badRequest(message: string, details?: unknown) {
  const body: ExportPdfErrorResponse = { code: "BAD_REQUEST", message, details };
  return NextResponse.json(body, {
    status: 400,
    headers: { "Cache-Control": "no-store" },
  });
}

function assertFinite(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

function normalizeRequest(payload: ExportPdfRequest) {
  const style = { ...defaultStyleConfig(), ...payload.style, ...payload.styleOverrides };
  const twoColumnGapEm =
    typeof payload.twoColumnGapEm === "number" && Number.isFinite(payload.twoColumnGapEm)
      ? payload.twoColumnGapEm
      : 2;

  return {
    title: payload.song.title,
    artist: payload.song.artist,
    rawText: payload.rawText,
    style,
    includeMeta: payload.includeMeta,
    paper: payload.paper,
    marginsMm: payload.marginsMm,
    twoColumn: payload.twoColumn,
    twoColumnGapEm,
    printUrl: payload.printUrl,
  } as const;
}

function toAbsolutePrintUrl(req: Request, maybeUrl: string): string | null {
  try {
    const raw = maybeUrl.trim();
    const origin = new URL(req.url).origin;
    if (!raw || raw.length > MAX_PRINT_URL_LENGTH) return null;
    const resolved = /^https?:\/\//i.test(raw) ? new URL(raw) : new URL(raw, origin);
    if (resolved.origin !== origin) return null;
    if (!resolved.pathname.startsWith("/print/")) return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

async function waitForPrintLayoutSettled(page: Page) {
  await page.evaluate(async () => {
    try {
      const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } })
        .fonts;
      if (fonts?.ready) await fonts.ready;
    } catch {}
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    await new Promise<void>((resolve) => setTimeout(resolve, 320));
  });
}

export async function POST(req: Request) {
  let raw: unknown;
  try {
    raw = (await req.json()) as unknown;
  } catch (e) {
    return badRequest("Invalid JSON body.", String(e));
  }

  if (!raw || typeof raw !== "object") {
    return badRequest("Missing request body.");
  }
  const payload = raw as Partial<ExportPdfRequest>;

  if (!payload.song || typeof payload.song !== "object") {
    return badRequest("Missing song.");
  }
  if (typeof payload.song.title !== "string") {
    return badRequest("Missing song.title.");
  }
  if (payload.song.title.trim().length > MAX_TITLE_LENGTH) {
    return badRequest("song.title is too long.");
  }
  if (
    typeof payload.song.artist === "string" &&
    payload.song.artist.trim().length > MAX_ARTIST_LENGTH
  ) {
    return badRequest("song.artist is too long.");
  }
  if (typeof payload.rawText !== "string") {
    return badRequest("Missing rawText.");
  }
  if (payload.rawText.length > MAX_RAW_TEXT_LENGTH) {
    return badRequest("rawText is too large.");
  }
  if (!payload.paper || typeof payload.paper !== "object") {
    return badRequest("Missing paper.");
  }
  if (typeof payload.paper.kind !== "string") {
    return badRequest("Missing paper.kind.");
  }
  if (!payload.marginsMm || typeof payload.marginsMm !== "object") {
    return badRequest("Missing marginsMm.");
  }
  const m = payload.marginsMm as {
    top?: unknown;
    right?: unknown;
    bottom?: unknown;
    left?: unknown;
  };
  for (const k of ["top", "right", "bottom", "left"] as const) {
    if (!assertFinite(m[k])) return badRequest(`Invalid marginsMm.${k}.`);
  }

  if (payload.paper.kind === "Custom") {
    const p = payload.paper as { widthMm?: unknown; heightMm?: unknown };
    if (!assertFinite(p.widthMm) || !assertFinite(p.heightMm)) {
      return badRequest("Custom paper requires widthMm and heightMm.");
    }
  }

  // 通过上述校验后，按 ExportPdfRequest 处理
  const normalized = normalizeRequest(payload as ExportPdfRequest);
  const snapshotTraceId =
    typeof payload.snapshotTraceId === "string" && payload.snapshotTraceId.trim().length > 0
      ? payload.snapshotTraceId.trim()
      : null;
  if (snapshotTraceId && snapshotTraceId.length > MAX_SNAPSHOT_TRACE_ID_LENGTH) {
    return badRequest("snapshotTraceId is too long.");
  }
  if (payload.snapshotPrintPrefs != null) {
    try {
      const raw = JSON.stringify(payload.snapshotPrintPrefs);
      if (raw.length > MAX_SNAPSHOT_PRINT_PREFS_LENGTH) {
        return badRequest("snapshotPrintPrefs is too large.");
      }
    } catch {
      return badRequest("snapshotPrintPrefs is invalid.");
    }
  }
  const absPrintUrl = toAbsolutePrintUrl(req, normalized.printUrl ?? "");
  if (!absPrintUrl) {
    return badRequest(
      "Missing printUrl. Export must render from /print/* to ensure style/layout parity.",
    );
  }
  const envPageRangesEnabled = parseEnvBoolean(process.env.PRINT_EXPORT_USE_PAGE_RANGES, true);
  const requestPageRangesEnabled =
    payload.exportFeatureFlags?.pageRanges == null
      ? false
      : payload.exportFeatureFlags.pageRanges;
  const pageRangesEnabled = envPageRangesEnabled && requestPageRangesEnabled;
  try {
    const pdfBuffer = await withExportPage(async (page) => {
      let layoutPagesCount = 0;
      // If the printUrl uses snapshot_key (short link), seed the snapshot into Playwright's
      // localStorage so /print can resolve it without embedding huge `snapshot=` in the URL.
      try {
        const u = new URL(absPrintUrl);
        const token = u.searchParams.get("snapshot_key");
        if (token && payload.rawText && payload.song?.title) {
          const now = Date.now();
          const snapshot = {
            id: payload.song.id,
            title: payload.song.title,
            artist: typeof payload.song.artist === "string" ? payload.song.artist : "",
            rawText: payload.rawText,
            style: payload.style ?? defaultStyleConfig(),
            printPrefs: payload.snapshotPrintPrefs,
          };
          const storageKey = `${PRINT_SNAPSHOT_STORAGE_PREFIX}${token}`;
          const storageValue = JSON.stringify({ ts: now, snapshot });
          await page.addInitScript(
            ({ key, value }) => {
              try {
                window.localStorage.setItem(key, value);
              } catch {
                // ignore
              }
            },
            { key: storageKey, value: storageValue },
          );
        }
      } catch {
        // ignore
      }
      await page.goto(absPrintUrl, { waitUntil: "networkidle" });
      // Export must settle in print media to avoid screen/print CSS divergence.
      await page.emulateMedia({ media: "print" });
      await waitForPrintLayoutSettled(page);
      const printInfo = await page.evaluate(() => {
        const pages = document.querySelectorAll(".page-container").length;
        const firstPage = document.querySelector(".page-container");
        const firstPageText = (firstPage?.textContent ?? "").trim();
        const pageMetrics = Array.from(document.querySelectorAll(".page-container"))
          .slice(0, 3)
          .map((el, idx) => {
            const rect = (el as HTMLElement).getBoundingClientRect();
            const pageStyle = window.getComputedStyle(el as HTMLElement);
            const body = (el as HTMLElement).querySelector("._22BVQ") as HTMLElement | null;
            const bodyStyle = body ? window.getComputedStyle(body) : null;
            return {
              index: idx,
              offsetTop: (el as HTMLElement).offsetTop,
              height: rect.height,
              scrollHeight: (el as HTMLElement).scrollHeight,
              marginTop: pageStyle.marginTop,
              marginBottom: pageStyle.marginBottom,
              breakAfter: pageStyle.breakAfter,
              pageBreakAfter: pageStyle.pageBreakAfter,
              textLength: (el.textContent ?? "").trim().length,
              bodyHeight: body?.getBoundingClientRect().height ?? 0,
              bodyScrollHeight: body?.scrollHeight ?? 0,
              bodyFontSize: bodyStyle?.fontSize ?? "",
              bodyLineHeight: bodyStyle?.lineHeight ?? "",
              bodyFontFamily: bodyStyle?.fontFamily ?? "",
            };
          });
        const bodyChildren = Array.from(document.body.children)
          .map((el, idx) => {
            const node = el as HTMLElement;
            const cs = window.getComputedStyle(node);
            const rect = node.getBoundingClientRect();
            return {
              index: idx,
              tag: node.tagName,
              id: node.id || "",
              className: node.className || "",
              display: cs.display,
              visibility: cs.visibility,
              position: cs.position,
              height: rect.height,
              scrollHeight: node.scrollHeight,
              textLength: (node.textContent ?? "").trim().length,
            };
          })
          .filter((x) => x.display !== "none" && x.visibility !== "hidden" && (x.height > 0 || x.textLength > 0))
          .slice(0, 10);
        return {
          pages,
          firstPageTextLength: firstPageText.length,
          firstPageHasSectionTitle: /\[[^\]]+\]/.test(firstPageText),
          pageMetrics,
          bodyHeight: document.body.getBoundingClientRect().height,
          bodyScrollHeight: document.body.scrollHeight,
          docScrollHeight: document.documentElement.scrollHeight,
          bodyChildren,
        };
      });
      layoutPagesCount = Number.isFinite(printInfo.pages) ? Math.max(1, printInfo.pages) : 0;
      // attach evidence to node logs (helps debug empty-tail-page incidents)
      void printInfo;

      // preferCSSPageSize: true 会优先使用 @page size + margin
      const buf = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
        ...(pageRangesEnabled && layoutPagesCount > 0
          ? { pageRanges: `1-${layoutPagesCount}` }
          : {}),
        // Header/footer 作为 P1 功能；MVP 先关闭，避免与 @page margin 冲突
        displayHeaderFooter: false,
      });
      return Buffer.from(buf);
    });

    const filename = `${normalized.title || "score"}.pdf`;
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(
          filename,
        )}"`,
        "Cache-Control": "no-store",
        ...(snapshotTraceId ? { "X-Print-Snapshot-Id": snapshotTraceId } : {}),
      },
    });
  } catch (e) {
    const body: ExportPdfErrorResponse = {
      code: "EXPORT_FAILED",
      message: "PDF export failed.",
    };
    void e;
    return NextResponse.json(body, {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

