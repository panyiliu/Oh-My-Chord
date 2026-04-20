import { mmToCssPx } from "@/lib/printLayoutMetrics";

/** 与 `.chord-studio-print-sheet` 的 `py-[12mm]` 上下合计 */
const SHEET_VERTICAL_PADDING_MM = 24;

/**
 * 预览/打印中与谱纸内容区垂直方向可用高度（扣除谱面块上下内边距）。
 * 假设外层卡片高度与纸张 `heightMm` 一致。
 */
export function scoreSheetInnerHeightPx(paperHeightMm: number): number {
  return Math.max(
    120,
    mmToCssPx(paperHeightMm) - mmToCssPx(SHEET_VERTICAL_PADDING_MM),
  );
}

/**
 * 与 `px-[15mm]` 左右内边距一致后的内容宽度（用于离屏测量换行高度）。
 */
export function scoreSheetInnerContentWidthPx(paperWidthMm: number): number {
  return Math.max(80, mmToCssPx(paperWidthMm - 30));
}
