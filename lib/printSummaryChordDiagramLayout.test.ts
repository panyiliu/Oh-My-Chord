import { describe, expect, it } from "vitest";
import {
  PRINT_SUMMARY_DIAGRAM_FOOTER_GAP_DEFAULT_PX,
  PRINT_SUMMARY_TITLE_DIAGRAM_GAP_DEFAULT_PX,
  coercePrintSummaryDiagramFooterGapPx,
  coercePrintSummaryTitleDiagramGapPx,
} from "@/lib/printSummaryChordDiagramLayout";

describe("printSummaryChordDiagramLayout", () => {
  it("uses defaults for invalid title gap", () => {
    expect(coercePrintSummaryTitleDiagramGapPx(undefined)).toBe(
      PRINT_SUMMARY_TITLE_DIAGRAM_GAP_DEFAULT_PX,
    );
    expect(coercePrintSummaryTitleDiagramGapPx(NaN)).toBe(
      PRINT_SUMMARY_TITLE_DIAGRAM_GAP_DEFAULT_PX,
    );
  });

  it("clamps title gap", () => {
    expect(coercePrintSummaryTitleDiagramGapPx(-3)).toBe(0);
    expect(coercePrintSummaryTitleDiagramGapPx(99)).toBe(48);
    expect(coercePrintSummaryTitleDiagramGapPx(11)).toBe(11);
  });

  it("uses defaults for invalid footer gap", () => {
    expect(coercePrintSummaryDiagramFooterGapPx(undefined)).toBe(
      PRINT_SUMMARY_DIAGRAM_FOOTER_GAP_DEFAULT_PX,
    );
  });

  it("clamps footer gap", () => {
    expect(coercePrintSummaryDiagramFooterGapPx(-1)).toBe(-1);
    expect(coercePrintSummaryDiagramFooterGapPx(-200)).toBe(-12);
    expect(coercePrintSummaryDiagramFooterGapPx(200)).toBe(64);
    expect(coercePrintSummaryDiagramFooterGapPx(12)).toBe(12);
  });
});
