import { describe, expect, it } from "vitest";
import { buildLiveSyncPayloadFromLab } from "@/lib/diagramLab/diagramLabPrintSync";
import { defaultDiagramLabState } from "@/lib/diagramLab/diagramLabTypes";

describe("buildLiveSyncPayloadFromLab", () => {
  it("includes summary spacing and diagram size fields used by /print", () => {
    const state = {
      ...defaultDiagramLabState,
      ui: {
        ...defaultDiagramLabState.ui,
        summaryTitleDiagramGapPx: 9,
        summaryDiagramFooterGapPx: 11,
        diagramWidthPx: 155,
        diagramHeightPx: 133,
      },
    };
    const p = buildLiveSyncPayloadFromLab(
      state,
      "sid",
      "T",
      "A",
      "raw",
    );
    expect(p.summaryTitleDiagramGapPx).toBe(9);
    expect(p.summaryDiagramFooterGapPx).toBe(11);
    expect(p.summaryDiagramSvgWidthPx).toBe(155);
    expect(p.summaryDiagramSvgHeightPx).toBe(133);
  });
});
