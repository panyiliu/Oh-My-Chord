"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { ChordSettings } from "svguitar";
import { runLayout } from "@/lib/layout/layoutEngine";
import { createMeasure } from "@/lib/layout/measure";
import type { PageLayout, UgUnit } from "@/lib/layout/ugTypes";
import type { StyleConfig } from "@/lib/types";
import { UgPageContainer } from "@/components/chord-studio/ug-print/UgPageContainer";
import { ChordDiagramSummary } from "@/components/chord-studio/svguitar/ChordDiagramSummary";
import { normalizeChordKey } from "@/components/chord-studio/svguitar/minimalChordShapes";
import { estimatePrintSummaryReservePx } from "@/lib/printSummaryReserveEstimate";

const MM_TO_PX = 96 / 25.4;
const PAGE_PADDING_MM = 12;

function countUniqueChords(units: UgUnit[]): number {
  const seen = new Set<string>();
  for (const u of units) {
    if (u.kind !== "CMdAe") continue;
    for (const tok of u.chordLine) {
      if (tok.type !== "chord") continue;
      const key = normalizeChordKey(tok.value);
      if (!key) continue;
      seen.add(key);
    }
  }
  return seen.size;
}

function measureMetaReservePx(metaTitle: string, metaArtist: string): number {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-10000px";
  host.style.top = "-10000px";
  host.style.visibility = "hidden";
  host.style.pointerEvents = "none";
  host.style.width = "210mm";

  const meta = document.createElement("div");
  meta.style.marginBottom = "12px";
  meta.style.paddingBottom = "8px";
  meta.style.borderBottom = "1px solid rgba(0,0,0,0.08)";
  const h1 = document.createElement("h1");
  h1.textContent = metaTitle;
  h1.style.margin = "0";
  h1.className = "cs-font-display text-2xl font-semibold text-[var(--ink)]";
  const p = document.createElement("p");
  p.textContent = metaArtist || " ";
  p.style.margin = "4px 0 0 0";
  p.style.fontSize = "14px";
  p.style.color = "#78716c";
  meta.appendChild(h1);
  meta.appendChild(p);
  host.appendChild(meta);
  document.body.appendChild(host);

  const rect = meta.getBoundingClientRect();
  const measured = Math.ceil(rect.height);
  document.body.removeChild(host);
  return measured;
}

export function UgScore({
  units,
  twoColumn,
  columnGapPx,
  paperWidthMm,
  paperHeightMm,
  paged,
  showMeta,
  showChordDiagrams = false,
  metaTitle,
  metaArtist,
  fontSizePx,
  lineHeight,
  styleConfig,
  summaryDiagramSettings,
  summaryDiagramLayout,
  summaryFirstBarreEmphasis,
  enableSinglePageAutoHeightFix = true,
}: {
  units: UgUnit[];
  twoColumn: boolean;
  columnGapPx: number;
  paperWidthMm: number;
  paperHeightMm: number;
  paged: boolean;
  showMeta: boolean;
  showChordDiagrams?: boolean;
  metaTitle: string;
  metaArtist: string;
  fontSizePx?: number;
  lineHeight?: number;
  styleConfig: StyleConfig;
  summaryDiagramSettings?: Partial<ChordSettings>;
  summaryDiagramLayout?: {
    cols?: number;
    svgHeightPx?: number;
    svgWidthPx?: number;
    cardHeightPx?: number;
    cardMinWidthPx?: number;
    navArrowSizePx?: number;
    navArrowRadiusPx?: number;
    navArrowBorderWidthPx?: number;
    navArrowOpacity?: number;
    navArrowGlyph?: "angle" | "triangle";
    cardShadowOpacity?: number;
    cardShadowBlurPx?: number;
    cardShadowOffsetYPx?: number;
    cardEnabled?: boolean;
    titleDiagramGapPx?: number;
    diagramFooterGapPx?: number;
    cardGapPx?: number;
    fretLabelOffsetXPx?: number;
    fretLabelLaneWidthPx?: number;
  };
  summaryFirstBarreEmphasis?: {
    enabled: boolean;
    strokeWidthScale: number;
    fillOpacity: number;
  };
  enableSinglePageAutoHeightFix?: boolean;
}) {
  const [pages, setPages] = useState<PageLayout[]>([]);
  const fallbackMono = '"Cascadia Mono", Consolas, "Courier New", monospace';
  /**
   * Alignment contract:
   * UG paired-lines rely on char-column anchors; lyric/chord rows must share
   * the same width model to keep chord positions stable in preview + print.
   */
  const layoutMonoFamily = styleConfig.chordFontFamily || fallbackMono;
  const lyricFontFamily = layoutMonoFamily;
  const chordFontFamily = layoutMonoFamily;
  const sectionFontFamily = layoutMonoFamily;
  const lyricFontPx = styleConfig.lyricFontSize ?? fontSizePx ?? 13;
  const chordFontPx = styleConfig.chordFontSize ?? lyricFontPx;
  const sectionFontPx = styleConfig.sectionFontSize ?? lyricFontPx;
  const lyricFontWeight = styleConfig.lyricBold ? 600 : 400;
  const chordFontWeight = styleConfig.chordBold ? 600 : 400;
  const sectionFontWeight = styleConfig.sectionBold ? 600 : 400;
  const lyricMeasureFont = useMemo(
    () => `${lyricFontWeight} ${lyricFontPx}px ${lyricFontFamily}`,
    [lyricFontWeight, lyricFontPx, lyricFontFamily],
  );
  const chordMeasureFont = useMemo(
    () => `${chordFontWeight} ${chordFontPx}px ${chordFontFamily}`,
    [chordFontWeight, chordFontPx, chordFontFamily],
  );
  const lyricMeasurer = useMemo(() => createMeasure(lyricMeasureFont), [lyricMeasureFont]);
  const chordMeasurer = useMemo(() => createMeasure(chordMeasureFont), [chordMeasureFont]);
  const measurementCssVars = useMemo(
    () =>
      ({
        "--ug-font-size": `${lyricFontPx}px`,
        "--ug-line-height": `${lineHeight ?? 1.5}`,
        "--ug-lyric-font-family": lyricFontFamily,
        "--ug-lyric-font-size": `${lyricFontPx}px`,
        "--ug-lyric-color": styleConfig.lyricColor,
        "--ug-lyric-font-weight": String(lyricFontWeight),
        "--ug-chord-font-family": chordFontFamily,
        "--ug-chord-font-size": `${chordFontPx}px`,
        "--ug-chord-color": styleConfig.chordColor,
        "--ug-chord-font-weight": String(chordFontWeight),
        "--ug-chord-shadow": styleConfig.chordShadow
          ? "0 1px 0 rgba(0,0,0,0.18)"
          : "none",
        "--ug-section-font-family": sectionFontFamily,
        "--ug-section-font-size": `${sectionFontPx}px`,
        "--ug-section-color": styleConfig.sectionColor,
        "--ug-section-font-weight": String(sectionFontWeight),
      }) satisfies Record<string, string>,
    [
      lyricFontPx,
      lyricFontFamily,
      lyricFontWeight,
      chordFontFamily,
      chordFontPx,
      chordFontWeight,
      sectionFontFamily,
      sectionFontPx,
      sectionFontWeight,
      lineHeight,
      styleConfig.lyricColor,
      styleConfig.chordColor,
      styleConfig.chordShadow,
      styleConfig.sectionColor,
    ],
  );
  useEffect(() => lyricMeasurer.destroy, [lyricMeasurer]);
  useEffect(() => chordMeasurer.destroy, [chordMeasurer]);

  useEffect(() => {
    const pageWidth = paperWidthMm * MM_TO_PX;
    const pageHeight = paperHeightMm * MM_TO_PX;
    const padding = PAGE_PADDING_MM * MM_TO_PX;
    const contentWidth = Math.max(1, pageWidth - padding * 2);
    const metaReserve = showMeta ? measureMetaReservePx(metaTitle, metaArtist) : 0;
    const estimatedSummaryReserve = showChordDiagrams
      ? estimatePrintSummaryReservePx({
          chordCount: countUniqueChords(units),
          contentWidthPx: contentWidth,
          layout: {
            cols: summaryDiagramLayout?.cols,
            svgHeightPx: summaryDiagramLayout?.svgHeightPx,
            cardMinWidthPx: summaryDiagramLayout?.cardMinWidthPx,
            navArrowSizePx: summaryDiagramLayout?.navArrowSizePx,
            cardEnabled: summaryDiagramLayout?.cardEnabled,
            titleDiagramGapPx: summaryDiagramLayout?.titleDiagramGapPx,
            diagramFooterGapPx: summaryDiagramLayout?.diagramFooterGapPx,
            cardGapPx: summaryDiagramLayout?.cardGapPx,
          },
        })
      : 0;
    const summaryReserve = showChordDiagrams ? estimatedSummaryReserve : 0;
    const firstPageReservedHeight = metaReserve + summaryReserve;
    const next = runLayout({
      units,
      mode: twoColumn ? "double" : "single",
      pageHeight: pageHeight - padding * 2,
      pageWidth,
      pagePadding: padding,
      columnGap: columnGapPx,
      measure: lyricMeasurer.measure,
      measureChord: chordMeasurer.measure,
      enablePagination: paged,
      firstPageReservedHeight,
      measurementCssVars,
    });

    setPages(next);
  }, [
    units,
    twoColumn,
    columnGapPx,
    paperWidthMm,
    paperHeightMm,
    paged,
    lyricMeasurer,
    chordMeasurer,
    showMeta,
    showChordDiagrams,
    metaTitle,
    metaArtist,
    measurementCssVars,
  ]);

  const summaryDeterministicLayout = useMemo(() => {
    if (!showChordDiagrams) return null;
    const pageWidth = paperWidthMm * MM_TO_PX;
    const padding = PAGE_PADDING_MM * MM_TO_PX;
    const contentWidthPx = Math.max(1, pageWidth - padding * 2);
    const chordCount = countUniqueChords(units);
    const maxCols = Math.max(1, Math.round(Number(summaryDiagramLayout?.cols ?? 10)));
    const gapPx = Math.max(0, Math.round(Number(summaryDiagramLayout?.cardGapPx ?? 6)));
    const minCardWidthPx = Math.max(
      40,
      Math.round(Number(summaryDiagramLayout?.cardMinWidthPx ?? 104)),
    );
    // Deterministic: choose the maximum feasible columns under the content width constraint,
    // bounded by user max cols and actual chord count.
    const feasibleCols = Math.floor((contentWidthPx + gapPx) / (minCardWidthPx + gapPx));
    const resolvedCols = Math.max(
      1,
      Math.min(maxCols, chordCount > 0 ? chordCount : maxCols, feasibleCols > 0 ? feasibleCols : 1),
    );
    const resolvedCardWidthPx = Math.max(
      1,
      Math.floor((contentWidthPx - (resolvedCols - 1) * gapPx) / resolvedCols),
    );
    return {
      contentWidthPx,
      chordCount,
      maxCols,
      gapPx,
      minCardWidthPx,
      resolvedCols,
      resolvedCardWidthPx,
    };
  }, [
    showChordDiagrams,
    paperWidthMm,
    units,
    summaryDiagramLayout?.cols,
    summaryDiagramLayout?.cardGapPx,
    summaryDiagramLayout?.cardMinWidthPx,
  ]);

  return (
    <div
      className="ug-score-root"
      data-page-count={pages.length}
      data-single-page-auto-height={enableSinglePageAutoHeightFix ? "1" : "0"}
      style={
        {
          ["--ug-col-gap" as string]: `${columnGapPx}px`,
          ["--ug-page-width" as string]: `${paperWidthMm}mm`,
          ["--ug-page-height" as string]: `${paperHeightMm}mm`,
          ...measurementCssVars,
        } as CSSProperties
      }
    >
      {pages.map((p) => (
        <UgPageContainer
          key={p.pageNumber}
          page={p}
          mode={twoColumn ? "double" : "single"}
          paged={paged}
          showMeta={showMeta && p.pageNumber === 1}
          summaryNode={
            showChordDiagrams && p.pageNumber === 1 ? (
              <ChordDiagramSummary
                units={units}
                show
                diagramSettings={summaryDiagramSettings}
                layout={summaryDiagramLayout}
                deterministicLayout={summaryDeterministicLayout ?? undefined}
                firstBarreEmphasis={summaryFirstBarreEmphasis}
              />
            ) : null
          }
          metaTitle={metaTitle}
          metaArtist={metaArtist}
        />
      ))}
    </div>
  );
}
