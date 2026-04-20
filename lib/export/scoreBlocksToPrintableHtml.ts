import { lyricLineToFlowTokens } from "@/lib/lyricLineFlowTokens";
import { parseSongChordly } from "@/lib/parser/parseChordly";
import type { StyleConfig } from "@/lib/types";

export type RenderPrintableHtmlInput = {
  title: string;
  artist?: string;
  rawText: string;
  style: StyleConfig;
  includeMeta: boolean;

  paper:
    | { kind: "A4" }
    | { kind: "Letter" }
    | { kind: "Custom"; widthMm: number; heightMm: number };
  marginsMm: { top: number; right: number; bottom: number; left: number };

  twoColumn: boolean;
  twoColumnGapEm: number;
};

function esc(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cssMm(n: number): string {
  // 保留 2 位即可；避免极长小数导致 PDF 渲染差异。
  const v = Math.round(n * 100) / 100;
  return `${v}mm`;
}

function paperCssSize(p: RenderPrintableHtmlInput["paper"]): string {
  if (p.kind === "A4") return "A4";
  if (p.kind === "Letter") return "Letter";
  return `${cssMm(p.widthMm)} ${cssMm(p.heightMm)}`;
}

function chordLiftEm(lineHeight: number): number {
  const lh = Math.max(1, lineHeight);
  return Math.min(1.25, 0.62 + (lh - 1) * 0.35);
}

function renderCss(input: RenderPrintableHtmlInput): string {
  const st = input.style;
  const colCount = input.twoColumn ? 2 : 1;
  const colGap = input.twoColumn ? `${input.twoColumnGapEm}em` : "0";

  return `
@page {
  size: ${paperCssSize(input.paper)};
  margin: ${cssMm(input.marginsMm.top)} ${cssMm(input.marginsMm.right)} ${cssMm(
    input.marginsMm.bottom,
  )} ${cssMm(input.marginsMm.left)};
}

html, body {
  margin: 0;
  padding: 0;
  background: #fff;
  color: #111827;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
  font-family: "Courier New", Courier, ui-monospace, monospace !important;
  line-height: 1.5 !important;
}

/* 版心根容器（长文档），由 Paged Media 引擎分页 */
.csDoc {
  width: 100%;
  box-sizing: border-box;
}

.csMeta {
  padding-bottom: 2.5mm;
  margin-bottom: 2.5mm;
  border-bottom: 0.25mm solid rgba(0,0,0,0.12);
}

.csTitle {
  font: 600 20px/1.15 ${st.sectionFontFamily};
  margin: 0;
  color: ${st.lyricColor};
}

.csArtist {
  margin: 3px 0 0 0;
  font: 400 12px/1.2 ${st.sectionFontFamily};
  color: rgba(0,0,0,0.55);
}

/* 多栏由 Paged Media 引擎负责；不使用 overflow:hidden 参与分页 */
.csBody {
  font-size: 13px;
  line-height: 1.5;
  column-count: ${colCount};
  column-gap: ${colGap};
  column-fill: auto;
}

.csSection {
  break-inside: avoid;
  page-break-inside: avoid;
  margin: 0 0 10px 0;
}

.csSectionHeading {
  break-after: avoid;
  page-break-after: avoid;
  font-weight: 800;
  margin: 0 0 10px 0;
}

.csLine {
  break-inside: avoid;
  page-break-inside: avoid;
  margin: 0;
  white-space: pre-wrap !important;
  word-break: keep-all;
}

/*
  关键：和弦通过“抬升”实现，但不依赖裁切。
  - 行容器用 padding-top 预留抬升空间 → 绝不削头
  - 不使用 overflow:hidden
*/
.csLine.hasChords {
  --chord-lift-em: ${chordLiftEm(st.lyricLineHeight).toFixed(4)};
  padding-top: calc(var(--chord-lift-em) * 1em + 0.20em);
}

.csChordToken {
  color: #1d4ed8;
  font-weight: 700;
  white-space: pre-wrap !important;
  position: relative;
  top: calc(-1 * var(--chord-lift-em) * 1em);
}

.csTextToken {
  white-space: pre-wrap !important;
}
`.trim();
}

function renderLineHtml(
  line: { lyric?: string; chords?: { chord: string; charIndex: number }[] },
): string {
  const tokens = lyricLineToFlowTokens({
    lyric: line.lyric ?? "",
    chords: line.chords ?? [],
  });

  const hasChords = (line.chords?.length ?? 0) > 0;
  const cls = hasChords ? "csLine hasChords" : "csLine";
  const parts = tokens.map((t) => {
    if (t.type === "chord") {
      return `<span class="csChordToken">${esc(t.value)}</span>`;
    }
    return `<span class="csTextToken">${esc(t.value)}</span>`;
  });

  // 空行仍要占位，避免段落间距被吞
  if (parts.length === 0) parts.push(`<span class="csTextToken"> </span>`);

  return `<div class="${cls}">${parts.join("")}</div>`;
}

export function scoreBlocksToPrintableHtml(input: RenderPrintableHtmlInput): string {
  const css = renderCss(input);
  const parsed = parseSongChordly(input.rawText, undefined, {
    implicitSongHeader: false,
  });

  const body: string[] = [];
  const metaTitle = input.title;
  const metaArtist = input.artist ?? "";
  for (let i = 0; i < parsed.sections.length; i++) {
    const sec = parsed.sections[i]!;
    body.push(`<div class="csSection" data-section-index="${i}">`);
    if (sec.label.trim() !== "") {
      body.push(`<h2 class="csSectionHeading">${esc(sec.label)}</h2>`);
    }
    for (const line of sec.lines) {
      body.push(renderLineHtml(line));
    }
    body.push("</div>");
  }

  const metaHtml = input.includeMeta
    ? `<header class="csMeta"><h1 class="csTitle">${esc(
        metaTitle,
      )}</h1>${metaArtist ? `<p class="csArtist">${esc(metaArtist)}</p>` : ""}</header>`
    : "";

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(metaTitle)}</title>
    <style>${css}</style>
  </head>
  <body>
    <div class="csDoc">
      ${metaHtml}
      <main class="csBody">
        ${body.join("\n")}
      </main>
    </div>
  </body>
</html>`;
}

