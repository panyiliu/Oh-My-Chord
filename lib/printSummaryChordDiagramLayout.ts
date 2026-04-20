/** 打印 / 汇总指法图：标题-图、图-变体按钮 间距默认值与归一化（兼容旧 live-sync JSON） */

export const PRINT_SUMMARY_TITLE_DIAGRAM_GAP_DEFAULT_PX = 4;
export const PRINT_SUMMARY_DIAGRAM_FOOTER_GAP_DEFAULT_PX = 6;
export const PRINT_SUMMARY_CARD_GAP_DEFAULT_PX = 6;

export function coercePrintSummaryTitleDiagramGapPx(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return PRINT_SUMMARY_TITLE_DIAGRAM_GAP_DEFAULT_PX;
  return Math.max(0, Math.min(48, n));
}

export function coercePrintSummaryDiagramFooterGapPx(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return PRINT_SUMMARY_DIAGRAM_FOOTER_GAP_DEFAULT_PX;
  return Math.max(-12, Math.min(64, n));
}

export function coercePrintSummaryCardGapPx(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return PRINT_SUMMARY_CARD_GAP_DEFAULT_PX;
  return Math.max(0, Math.min(40, n));
}
