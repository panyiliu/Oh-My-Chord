export type PrintPaperSize = "a4" | "letter" | "legal";

export type PrintPaperMeta = {
  id: PrintPaperSize;
  label: string;
  /** `@page size` 值（浏览器关键字或尺寸） */
  pageSizeCss: string;
  widthMm: number;
  heightMm: number;
};

export const PRINT_PAPER_PRESETS: readonly PrintPaperMeta[] = [
  { id: "a4", label: "A4", pageSizeCss: "A4", widthMm: 210, heightMm: 297 },
  {
    id: "letter",
    label: "Letter",
    pageSizeCss: "letter",
    widthMm: 216,
    heightMm: 279,
  },
  {
    id: "legal",
    label: "Legal",
    pageSizeCss: "legal",
    widthMm: 216,
    heightMm: 356,
  },
] as const;

export function printPaperMeta(id: PrintPaperSize): PrintPaperMeta {
  return PRINT_PAPER_PRESETS.find((p) => p.id === id) ?? PRINT_PAPER_PRESETS[0];
}
