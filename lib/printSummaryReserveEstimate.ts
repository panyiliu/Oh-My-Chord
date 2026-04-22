type SummaryLayoutForReserve = {
  cols?: number;
  svgHeightPx?: number;
  cardMinWidthPx?: number;
  navArrowSizePx?: number;
  cardEnabled?: boolean;
  titleDiagramGapPx?: number;
  diagramFooterGapPx?: number;
  cardGapPx?: number;
};

type EstimateSummaryReserveParams = {
  chordCount: number;
  contentWidthPx: number;
  titleFontSizePx?: number;
  layout?: SummaryLayoutForReserve;
};

const DEFAULT_COLS = 10;
const DEFAULT_CARD_MIN_WIDTH_PX = 104;
const DEFAULT_GAP_PX = 6;
const DEFAULT_SVG_HEIGHT_PX = 112;
const DEFAULT_TITLE_GAP_PX = 4;
const DEFAULT_FOOTER_GAP_PX = 6;
const DEFAULT_NAV_SIZE_PX = 15;
const DEFAULT_TITLE_FONT_SIZE_PX = 18;

function clampInt(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

/**
 * Estimate first-page summary reserve height using the same knobs exposed in print preview.
 * This keeps pagination input aligned with actual summary rendering and avoids over-reserving.
 */
export function estimatePrintSummaryReservePx(
  params: EstimateSummaryReserveParams,
): number {
  const { chordCount, contentWidthPx, layout } = params;
  if (!(chordCount > 0) || !(contentWidthPx > 0)) return 0;

  const gapPx = clampInt(layout?.cardGapPx ?? DEFAULT_GAP_PX, 0, 40);
  const cardMinWidthPx = clampInt(
    layout?.cardMinWidthPx ?? DEFAULT_CARD_MIN_WIDTH_PX,
    48,
    240,
  );
  const explicitCols = Number(layout?.cols);
  const derivedCols = Math.max(
    1,
    Math.floor((contentWidthPx + gapPx) / (cardMinWidthPx + gapPx)),
  );
  const cols = Number.isFinite(explicitCols) && explicitCols > 0
    ? clampInt(explicitCols, 1, 16)
    : derivedCols;
  const rows = Math.ceil(chordCount / cols);

  const titleFontSizePx = clampInt(
    params.titleFontSizePx ?? DEFAULT_TITLE_FONT_SIZE_PX,
    8,
    64,
  );
  const titleHeightPx = Math.ceil(titleFontSizePx * 1.15);
  const titleGapPx = clampInt(
    layout?.titleDiagramGapPx ?? DEFAULT_TITLE_GAP_PX,
    0,
    64,
  );
  const svgHeightPx = clampInt(layout?.svgHeightPx ?? DEFAULT_SVG_HEIGHT_PX, 48, 220);
  const footerGapPx = clampInt(
    layout?.diagramFooterGapPx ?? DEFAULT_FOOTER_GAP_PX,
    -12,
    64,
  );
  const navArrowSizePx = clampInt(
    layout?.navArrowSizePx ?? DEFAULT_NAV_SIZE_PX,
    10,
    40,
  );
  const footerHeightPx = navArrowSizePx + 2;
  const cardEnabled = layout?.cardEnabled !== false;
  const cardVerticalOverheadPx = cardEnabled ? 8 : 0;
  const containerOverheadPx = cardEnabled ? 12 : 0;

  const perItemHeight =
    titleHeightPx +
    titleGapPx +
    svgHeightPx +
    Math.max(0, footerGapPx) +
    footerHeightPx +
    cardVerticalOverheadPx;
  const bodyHeightPx = rows * perItemHeight + Math.max(0, rows - 1) * gapPx;

  // Keep a safety cushion to absorb print-media rounding, SVG load jitter, and font rasterization drift.
  // This value is intentionally conservative to avoid first-page overflow when summary is enabled.
  return Math.max(0, Math.ceil(bodyHeightPx + containerOverheadPx + 48));
}
