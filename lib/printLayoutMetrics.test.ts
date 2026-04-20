import { describe, expect, it } from "vitest";
import {
  mmToCssPx,
  paperContentWidthMm,
  paperContentWidthPx,
  PRINT_SCORE_SHEET_HORIZONTAL_MARGIN_MM_PER_SIDE,
} from "@/lib/printLayoutMetrics";

describe("printLayoutMetrics", () => {
  it("mmToCssPx matches 96dpi formula", () => {
    expect(mmToCssPx(25.4)).toBeCloseTo(96, 5);
  });

  it("paperContentWidthMm subtracts horizontal padding", () => {
    expect(paperContentWidthMm(210)).toBe(
      210 - 2 * PRINT_SCORE_SHEET_HORIZONTAL_MARGIN_MM_PER_SIDE,
    );
  });

  it("paperContentWidthPx is inner mm in px", () => {
    const innerMm = paperContentWidthMm(210);
    expect(paperContentWidthPx(210)).toBe(mmToCssPx(innerMm));
  });
});
