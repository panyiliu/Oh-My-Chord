import { buildPrintViewHref } from "@/lib/printViewSnapshot";
import { defaultStyleConfig } from "@/lib/types";
import type { DiagramLabState } from "@/lib/diagramLab/diagramLabTypes";
import type { DiagramLabLiveSyncPayload } from "@/lib/diagramLab/diagramLabLiveSync";
import {
  coercePrintSummaryDiagramFooterGapPx,
  coercePrintSummaryTitleDiagramGapPx,
} from "@/lib/printSummaryChordDiagramLayout";

export function buildLabRawText(chords: string[]): string {
  const pool = (chords.length ? chords : ["C", "G", "Am", "F", "Dm", "Em", "Bm", "Bb", "E", "A"]).filter(
    (x) => String(x ?? "").trim() !== "",
  );
  const pick = (start: number, count: number) => {
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      out.push(pool[(start + i) % pool.length] ?? "C");
    }
    return out.join("    ");
  };

  // Richer demo score: more chord lines + more lyrics so visual diffs are obvious.
  return [
    "[Verse]",
    pick(0, 8),
    "我们沿着旧路走，风把回声都吹散。",
    pick(3, 8),
    "你说别回头看，灯火会替我们作伴。",
    "",
    "[Pre-Chorus]",
    pick(6, 8),
    "当鼓点落下去，心跳刚好对齐拍。",
    pick(9, 8),
    "把每个转折都唱清楚，让空白也精彩。",
    "",
    "[Chorus]",
    pick(12, 8),
    "如果你听见我，就别把旋律藏起来。",
    pick(15, 8),
    "让和弦更锋利一点，让字体更像告白。",
    "",
    "[Bridge]",
    pick(18, 8),
    "换一种颜色试试，把位再大一点点。",
    pick(21, 8),
    "当横按被强调，你就能看见那条线。",
  ].join("\n");
}

export function buildPrintHrefFromLab(
  state: DiagramLabState,
  songId: string,
  title: string,
  artist: string,
  rawText: string,
) {
  const base = defaultStyleConfig();
  const fontFamily = state.chordSettings.fontFamily ?? base.chordFontFamily;
  const fontSize = Number(state.chordSettings.titleFontSize ?? base.lyricFontSize);
  const chordColor = String(state.chordSettings.color ?? base.chordColor);
  const lyricColor = String(state.chordSettings.color ?? base.lyricColor);
  const href = buildPrintViewHref({
    songId,
    snapshot: {
      id: songId,
      title,
      artist,
      rawText,
      style: {
        ...base,
        chordFontFamily: fontFamily,
        lyricFontFamily: fontFamily,
        sectionFontFamily: fontFamily,
        chordFontSize: Math.max(10, Math.min(40, Math.round(fontSize / 3))),
        lyricFontSize: Math.max(10, Math.min(40, Math.round(fontSize / 3))),
        sectionFontSize: Math.max(10, Math.min(40, Math.round(fontSize / 3))),
        chordColor,
        lyricColor,
      },
    },
    paper: state.ui.printPaper,
    fontStep: 0,
    twoColumnMode: state.ui.printTwoColumnMode,
    twoColumnGapEm: state.ui.printTwoColumnGapEm,
    showMeta: state.ui.showMeta,
  });
  const glue = href.includes("?") ? "&" : "?";
  return `${href}${glue}lab_sync=1`;
}

export function buildLiveSyncPayloadFromLab(
  state: DiagramLabState,
  songId: string,
  title: string,
  artist: string,
  rawText: string,
): DiagramLabLiveSyncPayload {
  const base = defaultStyleConfig();
  const fontFamily = state.chordSettings.fontFamily ?? base.chordFontFamily;
  const titleFontSize = Number(state.chordSettings.titleFontSize ?? 42);
  const fontSize = Math.max(10, Math.min(40, Math.round(titleFontSize / 3)));
  const chordColor = String(state.chordSettings.color ?? base.chordColor);
  const lyricColor = String(state.chordSettings.color ?? base.lyricColor);
  /** 与 Diagram Lab「把位字号」一致；未设置时回退到速览字号 */
  const summaryFretPx = Math.round(
    Number(state.chordSettings.fretLabelFontSize ?? state.ui.summaryFretLabelFontSize),
  );
  return {
    updatedAt: Date.now(),
    songId,
    title,
    artist,
    rawText,
    style: {
      ...base,
      chordFontFamily: fontFamily,
      lyricFontFamily: fontFamily,
      sectionFontFamily: fontFamily,
      chordFontSize: fontSize,
      lyricFontSize: fontSize,
      sectionFontSize: fontSize,
      chordColor,
      lyricColor,
    },
    showMeta: state.ui.showMeta,
    paper: state.ui.printPaper,
    twoColumnMode: state.ui.printTwoColumnMode,
    twoColumnGapEm: state.ui.printTwoColumnGapEm,
    firstBarreEmphasisEnabled: state.ui.firstBarreEmphasisEnabled,
    firstBarreStrokeWidthScale: state.ui.firstBarreStrokeWidthScale,
    firstBarreFillOpacity: state.ui.firstBarreFillOpacity,
    summaryFretLabelFontSize: summaryFretPx,
    summaryTitleFontSize: titleFontSize,
    summaryDiagramCols: state.ui.summaryCols,
    summaryDiagramSvgHeightPx: state.ui.diagramHeightPx,
    summaryDiagramCardHeightPx: state.ui.chartHeight,
    summaryDiagramSvgWidthPx: state.ui.diagramWidthPx,
    summaryTitleDiagramGapPx: coercePrintSummaryTitleDiagramGapPx(
      state.ui.summaryTitleDiagramGapPx,
    ),
    summaryDiagramFooterGapPx: coercePrintSummaryDiagramFooterGapPx(
      state.ui.summaryDiagramFooterGapPx,
    ),
    summaryCardMinWidthPx: state.ui.cardMinWidth,
    summaryNavArrowSizePx: state.ui.navArrowSize,
    summaryNavArrowRadiusPx: state.ui.navArrowRadius,
    summaryNavArrowBorderWidthPx: state.ui.navArrowBorderWidth,
    summaryNavArrowOpacity: state.ui.navArrowOpacity,
    summaryNavArrowGlyph: state.ui.navArrowGlyph,
    summaryCardShadowOpacity: state.ui.cardShadowOpacity,
    summaryCardShadowBlurPx: state.ui.cardShadowBlur,
    summaryCardShadowOffsetYPx: state.ui.cardShadowOffsetY,
    summaryCardEnabled: state.ui.showCardBackground,
    summaryChordSettings: {
      ...state.chordSettings,
      fretLabelFontSize: summaryFretPx,
      noPosition: !state.ui.showSummaryPosition,
      showFingerText: false,
      showBarreText: false,
      suppressFingersCoveredByBarre: true,
    },
    showChordDiagrams: true,
  };
}
