/**
 * 打印预览：纸张内容区宽度（mm→px），与 `.chord-studio-print-sheet` 的 `px-[15mm]` 一致。
 * 谱面列宽以运行时 DOM 实测为准（见 ChordScoreSheet ScoreBlock），不再用公式推导栏宽。
 */

/** CSS mm → px（96dpi，与浏览器一致） */
export function mmToCssPx(mm: number): number {
  return (mm * 96) / 25.4;
}

/** 与 `.chord-studio-print-sheet` 的 `px-[15mm]` 左右各 15mm */
export const PRINT_SCORE_SHEET_HORIZONTAL_MARGIN_MM_PER_SIDE = 15;

/** 纸张减去左右内边距后的内容区宽度（mm） */
export function paperContentWidthMm(paperWidthMm: number): number {
  return paperWidthMm - 2 * PRINT_SCORE_SHEET_HORIZONTAL_MARGIN_MM_PER_SIDE;
}

/** 内边距后、单栏可用的内容宽度（px） */
export function paperContentWidthPx(paperWidthMm: number): number {
  return mmToCssPx(paperContentWidthMm(paperWidthMm));
}
