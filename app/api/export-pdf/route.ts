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
  const absPrintUrl = toAbsolutePrintUrl(req, normalized.printUrl ?? "");
  if (!absPrintUrl) {
    return badRequest(
      "Missing printUrl. Export must render from /print/* to ensure style/layout parity.",
    );
  }
  try {
    const pdfBuffer = await withExportPage(async (page) => {
      let layoutPagesCount = 0;
      await page.goto(absPrintUrl, { waitUntil: "networkidle" });
      await waitForPrintLayoutSettled(page);
      const screenInfo = await page.evaluate(() => {
        const pages = document.querySelectorAll(".page-container").length;
        const firstPage = document.querySelector(".page-container");
        const firstPageText = (firstPage?.textContent ?? "").trim();
        return {
          pages,
          firstPageTextLength: firstPageText.length,
          firstPageHasSectionTitle: /\[[^\]]+\]/.test(firstPageText),
        };
      });

      await page.emulateMedia({ media: "print" });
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
      void screenInfo;
      void printInfo;

      // preferCSSPageSize: true 会优先使用 @page size + margin
      const buf = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
        ...(layoutPagesCount > 0 ? { pageRanges: `1-${layoutPagesCount}` } : {}),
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

