import { describe, expect, it } from "vitest";
import { estimatePrintSummaryReservePx } from "@/lib/printSummaryReserveEstimate";

describe("estimatePrintSummaryReservePx", () => {
  it("returns 0 when no chords", () => {
    expect(
      estimatePrintSummaryReservePx({
        chordCount: 0,
        contentWidthPx: 700,
      }),
    ).toBe(0);
  });

  it("honors explicit columns to avoid over-reserve", () => {
    const autoColsReserve = estimatePrintSummaryReservePx({
      chordCount: 30,
      contentWidthPx: 700,
      titleFontSizePx: 18,
      layout: {
        cols: undefined,
        svgHeightPx: 112,
        cardGapPx: 6,
        cardMinWidthPx: 104,
        cardEnabled: false,
      },
    });
    const explicitColsReserve = estimatePrintSummaryReservePx({
      chordCount: 30,
      contentWidthPx: 700,
      titleFontSizePx: 18,
      layout: {
        cols: 10,
        svgHeightPx: 112,
        cardGapPx: 6,
        cardMinWidthPx: 104,
        cardEnabled: false,
      },
    });

    expect(explicitColsReserve).toBeLessThan(autoColsReserve);
  });

  it("changes with title/svg/footer controls", () => {
    const compact = estimatePrintSummaryReservePx({
      chordCount: 16,
      contentWidthPx: 700,
      titleFontSizePx: 12,
      layout: {
        cols: 8,
        svgHeightPx: 96,
        titleDiagramGapPx: 0,
        diagramFooterGapPx: 0,
        cardGapPx: 2,
        cardEnabled: false,
      },
    });
    const roomy = estimatePrintSummaryReservePx({
      chordCount: 16,
      contentWidthPx: 700,
      titleFontSizePx: 24,
      layout: {
        cols: 8,
        svgHeightPx: 140,
        titleDiagramGapPx: 10,
        diagramFooterGapPx: 12,
        cardGapPx: 10,
        cardEnabled: false,
      },
    });

    expect(roomy).toBeGreaterThan(compact);
  });
});
