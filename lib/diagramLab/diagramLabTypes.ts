import type { ChordSettings } from "svguitar";

export type DiagramArrowGlyph = "angle" | "triangle";

export type DiagramLabUiSettings = {
  diagramWidthPx: number;
  diagramHeightPx: number;
  summaryCols: number;
  summaryDiagramHeightPx: number;
  visibleCount: number;
  cardMinWidth: number;
  chartHeight: number;
  summaryFretLabelFontSize: number;
  hoverCardWidth: number;
  hoverChartHeight: number;
  hoverFretLabelFontSize: number;
  showSummaryPosition: boolean;
  showHoverPosition: boolean;
  cardShadowOpacity: number;
  cardShadowBlur: number;
  cardShadowOffsetY: number;
  navArrowSize: number;
  navArrowRadius: number;
  navArrowBorderWidth: number;
  navArrowOpacity: number;
  navArrowGlyph: DiagramArrowGlyph;
  showCardBackground: boolean;
  showMeta: boolean;
  metaTitle: string;
  metaArtist: string;
  useRawTextOverride: boolean;
  rawTextOverride: string;
  printPaper: "a4" | "letter" | "legal";
  printTwoColumnMode: boolean;
  printTwoColumnGapEm: number;
  firstBarreEmphasisEnabled: boolean;
  firstBarreStrokeWidthScale: number;
  firstBarreFillOpacity: number;
  /** 汇总区：和弦标题与图之间的间距（px），与打印预览一致 */
  summaryTitleDiagramGapPx: number;
  /** 汇总区：指法图与底部变体按钮之间的间距（px） */
  summaryDiagramFooterGapPx: number;
  /** 汇总区：和弦卡片之间间距（px） */
  summaryCardGapPx: number;
  /** 汇总区：把位标签横向偏移（px，负值更靠近和弦图） */
  summaryFretLabelOffsetXPx: number;
  /** 汇总区：把位标签预留槽宽（px） */
  summaryFretLabelLaneWidthPx: number;
};

export type DiagramLabState = {
  chordSettings: Partial<ChordSettings>;
  ui: DiagramLabUiSettings;
};

export const DIAGRAM_LAB_STORAGE_KEY = "diagram-lab:v1";

export const defaultDiagramLabState: DiagramLabState = {
  chordSettings: {
    style: "normal",
    orientation: "vertical",
    strings: 6,
    frets: 5,
    position: 1,
    fixedDiagramPosition: true,
    fretSize: 1.5,
    sidePadding: 0.2,
    title: "",
    titleFontSize: 48,
    titleBottomMargin: 0,
    fretLabelFontSize: 28,
    fingerSize: 0.65,
    fingerTextSize: 24,
    fingerStrokeWidth: 0,
    strokeWidth: 2,
    shape: "circle",
    showFingerText: true,
    showBarreText: true,
    suppressFingersCoveredByBarre: false,
    barreChordStyle: "rectangle",
    barreChordStrokeWidth: 1,
    barreChordRadius: 0.18,
    barreSize: 0.65,
    linkBarreThicknessToFingerSize: true,
    fretLabelPosition: "right",
    showFretMarkers: true,
    fretMarkerShape: "circle",
    fretMarkerSize: 0.4,
    fretMarkerColor: "#666666",
    doubleFretMarkerDistance: 0.4,
    emptyStringIndicatorSize: 0.6,
    backgroundColor: "#ffffff",
    color: "#111111",
    fingerColor: "#111111",
    fingerTextColor: "#ffffff",
    fingerStrokeColor: "#111111",
    barreChordStrokeColor: "#111111",
    barreChordFillEnabled: true,
    barreChordFillColor: "#111111",
    tuningsFontSize: 28,
    fontFamily: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
    watermark: "",
    watermarkColor: "#999999",
    watermarkFontSize: 12,
    noPosition: false,
  },
  ui: {
    diagramWidthPx: 240,
    diagramHeightPx: 170,
    summaryCols: 8,
    summaryDiagramHeightPx: 96,
    visibleCount: 20,
    cardMinWidth: 128,
    chartHeight: 98,
    summaryFretLabelFontSize: 28,
    hoverCardWidth: 176,
    hoverChartHeight: 118,
    hoverFretLabelFontSize: 24,
    showSummaryPosition: true,
    showHoverPosition: true,
    cardShadowOpacity: 0.18,
    cardShadowBlur: 22,
    cardShadowOffsetY: 8,
    navArrowSize: 16,
    navArrowRadius: 4,
    navArrowBorderWidth: 1,
    navArrowOpacity: 0.85,
    navArrowGlyph: "angle",
    showCardBackground: false,
    showMeta: true,
    metaTitle: "打印仿真 · 参数实验室",
    metaArtist: "Diagram Lab",
    useRawTextOverride: false,
    rawTextOverride: "",
    printPaper: "a4",
    printTwoColumnMode: false,
    printTwoColumnGapEm: 2,
    firstBarreEmphasisEnabled: false,
    firstBarreStrokeWidthScale: 1.6,
    firstBarreFillOpacity: 0.9,
    summaryTitleDiagramGapPx: 4,
    summaryDiagramFooterGapPx: 6,
    summaryCardGapPx: 6,
    summaryFretLabelOffsetXPx: 0,
    summaryFretLabelLaneWidthPx: 18,
  },
};

export function mergeDiagramLabState(
  incoming: Partial<DiagramLabState> | null | undefined,
): DiagramLabState {
  if (!incoming) return defaultDiagramLabState;
  const incomingVisibleCount = (incoming.ui as Partial<DiagramLabUiSettings> | undefined)
    ?.visibleCount;
  return {
    chordSettings: {
      ...defaultDiagramLabState.chordSettings,
      ...(incoming.chordSettings ?? {}),
    },
    ui: {
      ...defaultDiagramLabState.ui,
      ...(incoming.ui ?? {}),
      // Requirement: card background option is retired and always hidden/disabled.
      showCardBackground: false,
      // Migration: older localStorage may pin visibleCount to small values (e.g. 6)
      // which makes the lab look too sparse; keep at least 20 for readability.
      visibleCount:
        typeof incomingVisibleCount === "number"
          ? Math.max(20, Math.floor(incomingVisibleCount))
          : defaultDiagramLabState.ui.visibleCount,
    },
  };
}
