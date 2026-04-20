import { describe, expect, it } from "vitest";
import { patchChordSettingsForFretLabelReadability } from "@/lib/svguitar/fretLabelReadability";

describe("patchChordSettingsForFretLabelReadability", () => {
  it("does not clamp fret label font size", () => {
    const patch = patchChordSettingsForFretLabelReadability(
      { title: "Bm", position: 7, fingers: [], barres: [] },
      {
        strings: 6,
        fingerSize: 0.65,
        sidePadding: 0.11,
        fretLabelFontSize: 72,
      },
    );
    expect(patch).toEqual({});
  });

  it("does nothing for first-position chords", () => {
    const patch = patchChordSettingsForFretLabelReadability(
      { title: "C", position: 1, fingers: [], barres: [] },
      { sidePadding: 0.11, fretLabelFontSize: 72 },
    );
    expect(patch).toEqual({});
  });
});
