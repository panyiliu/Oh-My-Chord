import { describe, expect, it } from "vitest";
import { patchChordSettingsForFretLabelReadability } from "@/lib/svguitar/fretLabelReadability";

describe("patchChordSettingsForFretLabelReadability", () => {
  it("clamps fret label font size without changing sidePadding", () => {
    const patch = patchChordSettingsForFretLabelReadability(
      { title: "Bm", position: 7, fingers: [], barres: [] },
      {
        strings: 6,
        fingerSize: 0.65,
        sidePadding: 0.11,
        fretLabelFontSize: 72,
      },
    );
    expect(patch.sidePadding).toBeUndefined();
    expect(typeof patch.fretLabelFontSize).toBe("number");
    expect((patch.fretLabelFontSize ?? 0) < 72).toBe(true);
  });

  it("does nothing for first-position chords", () => {
    const patch = patchChordSettingsForFretLabelReadability(
      { title: "C", position: 1, fingers: [], barres: [] },
      { sidePadding: 0.11, fretLabelFontSize: 72 },
    );
    expect(patch).toEqual({});
  });
});
