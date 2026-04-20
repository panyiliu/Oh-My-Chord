"use client";

/** 打印/预览谱面：迁移到 UG layout engine（single/double 独立断点策略） */

import type { RefObject } from "react";
import { forwardRef, useEffect, useMemo } from "react";
import type { ChordSettings } from "svguitar";
import { recognizeUnits } from "@/lib/parser/recognizeUnits";
import type { PrintPaperMeta } from "@/lib/printPaper";
import type { Song, StyleConfig } from "@/lib/types";
import { UgScore } from "@/components/chord-studio/ug-print/UgScore";

export type ChordScoreSheetProps = {
  song: Song;
  rawText: string;
  metaTitle: string;
  metaArtist: string;
  scoreStyle: StyleConfig;
  printShowMeta: boolean;
  printShowChordDiagrams?: boolean;
  printTwoColumnMode: boolean;
  printTwoColumnGapEm?: number;
  paperPreview: PrintPaperMeta;
  paged?: boolean;
  showOuterFrame?: boolean;
  frameMode?: "paper" | "editor-fixed";
  /** 为 true 时不包一层自带 overflow 的滚动壳，由外层统一滚动（编辑器多段预览） */
  embedInParentScroll?: boolean;
  scrollRef?: RefObject<HTMLDivElement | null>;
  onScroll?: React.UIEventHandler<HTMLDivElement>;
  viewportMode?: "default" | "flush";
  summaryDiagramSettings?: Partial<ChordSettings>;
  summaryFirstBarreEmphasis?: {
    enabled: boolean;
    strokeWidthScale: number;
    fillOpacity: number;
  };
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
};

type ScoreBlockProps = {
  rawText: string;
  metaTitle: string;
  metaArtist: string;
  scoreStyle: StyleConfig;
  printShowMeta: boolean;
  printShowChordDiagrams: boolean;
  printTwoColumnMode: boolean;
  printTwoColumnGapEm: number;
  paperPreview: PrintPaperMeta;
  paged: boolean;
  editorFlowMode: boolean;
  ugFontSizePx: number;
  ugLineHeight: number;
  summaryDiagramSettings?: Partial<ChordSettings>;
  summaryFirstBarreEmphasis?: {
    enabled: boolean;
    strokeWidthScale: number;
    fillOpacity: number;
  };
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
};

const ScoreBlock = forwardRef<HTMLDivElement, ScoreBlockProps>(
  function ScoreBlock(
    {
      rawText,
      metaTitle,
      metaArtist,
      scoreStyle,
      printShowMeta,
      printShowChordDiagrams,
      printTwoColumnMode,
      printTwoColumnGapEm,
      paperPreview,
      paged,
      editorFlowMode,
      ugFontSizePx,
      ugLineHeight,
      summaryDiagramSettings,
      summaryFirstBarreEmphasis,
      summaryDiagramLayout,
    },
    ref,
  ) {
    const units = useMemo(() => recognizeUnits(rawText), [rawText]);

    useEffect(() => {
      // Debug: confirm whether chord tokens are recognized from rawText.
      // This helps verify transpose consistency end-to-end.
      const chordValues: string[] = [];
      try {
        for (const u of units) {
          if (u.kind !== "CMdAe") continue;
          for (const tok of u.chordLine) {
            if (tok.type === "chord" && tok.value.trim() !== "") {
              chordValues.push(tok.value);
            }
          }
        }

        const firstChord = chordValues[0] ?? "";
        // #region agent log
        fetch("http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "9ee376",
          },
          body: JSON.stringify({
            sessionId: "9ee376",
            runId: "postfix_chordtokens",
            hypothesisId: "H9",
            location: "ChordScoreSheet.tsx:ScoreBlock:recognizedChordTokens",
            message: "recognized chord tokens from rawText",
            data: {
              rawTextPrefix: String(rawText ?? "").slice(0, 80),
              chordTokenCount: chordValues.length,
              firstChord,
            },
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion
      } catch {
        // Never break rendering due to debug instrumentation.
      }
    }, [units, rawText]);
    const sheetClass = paged
      ? "box-border bg-transparent px-0 py-0"
      : editorFlowMode
        ? "chord-studio-editor-preview-sheet box-border bg-white p-3 dark:bg-white"
        : "chord-studio-print-sheet box-border bg-white px-[15mm] py-[12mm] dark:bg-white";
    const sheetStyle = paged
      ? undefined
      : ({
          fontFamily: "var(--font-mono)",
          fontSize: "13px",
          lineHeight: 1.5,
        } as const);
    return (
      <div ref={ref} className="min-w-0">
        <div className={sheetClass} style={sheetStyle}>
          <UgScore
            units={units}
            twoColumn={printTwoColumnMode}
            columnGapPx={printTwoColumnGapEm * scoreStyle.lyricFontSize}
            paperWidthMm={paperPreview.widthMm}
            paperHeightMm={paperPreview.heightMm}
            paged={paged}
            showMeta={printShowMeta}
            showChordDiagrams={printShowChordDiagrams}
            metaTitle={metaTitle}
            metaArtist={metaArtist}
            fontSizePx={ugFontSizePx}
            lineHeight={ugLineHeight}
            styleConfig={scoreStyle}
            summaryDiagramSettings={summaryDiagramSettings}
            summaryFirstBarreEmphasis={summaryFirstBarreEmphasis}
            summaryDiagramLayout={summaryDiagramLayout}
          />
        </div>
      </div>
    );
  },
);

export function ChordScoreSheet({
  song: _song,
  rawText,
  metaTitle,
  metaArtist,
  scoreStyle,
  printShowMeta,
  printShowChordDiagrams = false,
  printTwoColumnMode,
  printTwoColumnGapEm = 2,
  paperPreview,
  paged = false,
  showOuterFrame = true,
  frameMode = "paper",
  embedInParentScroll = false,
  scrollRef,
  onScroll,
  viewportMode = "default",
  summaryDiagramSettings,
  summaryFirstBarreEmphasis,
  summaryDiagramLayout,
}: ChordScoreSheetProps) {
  void _song;
  const effectiveScoreStyle =
    frameMode === "editor-fixed"
      ? {
          ...scoreStyle,
          lyricFontFamily: "var(--font-mono)",
          chordFontFamily: "var(--font-mono)",
          sectionFontFamily: "var(--font-mono)",
          chordBold: false,
          lyricBold: false,
          sectionBold: false,
          chordFontSize: scoreStyle.lyricFontSize,
          sectionFontSize: scoreStyle.lyricFontSize,
        }
      : scoreStyle;
  const scoreProps: ScoreBlockProps = {
    rawText,
    metaTitle,
    metaArtist,
    scoreStyle: effectiveScoreStyle,
    printShowMeta,
    printShowChordDiagrams,
    printTwoColumnMode,
    printTwoColumnGapEm,
    paperPreview,
    paged,
    editorFlowMode: !paged && frameMode === "editor-fixed",
    ugFontSizePx: scoreStyle.lyricFontSize,
    ugLineHeight: scoreStyle.lyricLineHeight,
    summaryDiagramSettings,
    summaryFirstBarreEmphasis,
    summaryDiagramLayout,
  };

  const paperW = `${paperPreview.widthMm}mm`;

  const inner = showOuterFrame ? (
    <div
      className={`print-preview-page relative box-border rounded-sm bg-white shadow-[0_4px_18px_rgba(0,0,0,0.1)] dark:bg-white print:rounded-none print:shadow-none ${
        frameMode === "editor-fixed" ? "overflow-x-hidden overflow-y-visible" : "overflow-visible"
      }`}
      style={{
        width: frameMode === "editor-fixed" ? "min(100%, 760px)" : paperW,
        minHeight: frameMode === "editor-fixed" ? "520px" : `${paperPreview.heightMm}mm`,
      }}
    >
      <div className="relative overflow-visible print:overflow-visible">
        <ScoreBlock {...scoreProps} />
      </div>
    </div>
  ) : (
    <div className="relative w-full overflow-visible print:overflow-visible">
      <ScoreBlock {...scoreProps} />
    </div>
  );

  const viewport = (
    <div
      className={`print-preview-viewport chord-studio-no-print flex print:bg-transparent print:p-0 ${
        viewportMode === "flush"
          ? "print-preview-viewport--flush justify-start bg-transparent p-0"
          : `px-3 py-4 sm:px-4 dark:bg-stone-900/40 ${
              showOuterFrame ? "justify-center bg-[#f6f6f6]" : "justify-start bg-transparent"
            }`
      }`}
    >
      {inner}
    </div>
  );

  if (embedInParentScroll) {
    return viewport;
  }

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      data-score-scroll-host="1"
      className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-auto"
    >
      {viewport}
    </div>
  );
}
