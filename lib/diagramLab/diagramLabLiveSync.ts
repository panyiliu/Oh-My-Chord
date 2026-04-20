import type { PrintPaperSize } from "@/lib/printPaper";
import type { StyleConfig } from "@/lib/types";
import type { ChordSettings } from "svguitar";

export const DIAGRAM_LAB_LIVE_SYNC_KEY = "diagram-lab:live-print-sync:v1";

export type DiagramLabLiveSyncPayload = {
  updatedAt: number;
  songId: string;
  title: string;
  artist: string;
  rawText: string;
  style: StyleConfig;
  showMeta: boolean;
  paper: PrintPaperSize;
  twoColumnMode: boolean;
  twoColumnGapEm: number;
  firstBarreEmphasisEnabled: boolean;
  firstBarreStrokeWidthScale: number;
  firstBarreFillOpacity: number;
  summaryFretLabelFontSize: number;
  summaryTitleFontSize: number;
  summaryDiagramCols: number;
  summaryDiagramSvgHeightPx: number;
  summaryDiagramCardHeightPx: number;
  summaryDiagramSvgWidthPx: number;
  /** 和弦名与指法图之间的间距（px） */
  summaryTitleDiagramGapPx?: number;
  /** 指法图与底部变体 ‹ › 区之间的间距（px） */
  summaryDiagramFooterGapPx?: number;
  /** 和弦卡片之间间距（px） */
  summaryCardGapPx?: number;
  summaryFretLabelOffsetXPx?: number;
  summaryFretLabelLaneWidthPx?: number;
  summaryCardMinWidthPx: number;
  summaryNavArrowSizePx: number;
  summaryNavArrowRadiusPx: number;
  summaryNavArrowBorderWidthPx: number;
  summaryNavArrowOpacity: number;
  summaryNavArrowGlyph: "angle" | "triangle";
  summaryCardShadowOpacity: number;
  summaryCardShadowBlurPx: number;
  summaryCardShadowOffsetYPx: number;
  summaryCardEnabled: boolean;
  summaryChordSettings: Partial<ChordSettings>;
  showChordDiagrams: boolean;
};

export function saveDiagramLabLiveSyncPayload(
  payload: DiagramLabLiveSyncPayload,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DIAGRAM_LAB_LIVE_SYNC_KEY,
      JSON.stringify(payload),
    );
  } catch {
    // ignore storage errors
  }
}

export function loadDiagramLabLiveSyncPayload():
  | DiagramLabLiveSyncPayload
  | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DIAGRAM_LAB_LIVE_SYNC_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DiagramLabLiveSyncPayload;
  } catch {
    return null;
  }
}
