import type { Chord, ChordSettings } from "svguitar";

/** Matches svguitar's internal vertical canvas width (`constants.width`). */
export const SVGUITAR_VIEWBOX_WIDTH = 400;

/**
 * svguitar draws the "Nfr" label inside a fixed 400px-wide viewBox. If the measured
 * text width would extend past the right edge, it recursively scales the font by 0.9
 * until it fits — so large `fretLabelFontSize` values often *look* ineffective.
 *
 * Available horizontal margin for a RIGHT-side label is approximately `startX - padding`
 * where `startX = width * sidePadding` (same inset is used on both sides).
 * Increasing `sidePadding` narrows the neck but widens that margin.
 */
export function minSidePaddingForFretLabelWidth(args: {
  strings: number;
  fingerSizeRel: number;
  fretLabelFontSize: number;
  /** Estimated text width ≈ factor * fontSize for labels like "12fr". */
  textWidthFactor?: number;
  /** Do not push side padding beyond this (neck would collapse). */
  maxSidePadding?: number;
}): number {
  const n = Math.max(2, Math.floor(args.strings));
  const fs = Math.max(1, args.fretLabelFontSize);
  const fingerRel = Math.max(0.05, args.fingerSizeRel);
  const textWidthFactor = args.textWidthFactor ?? 1.65;
  const maxS = Math.min(0.48, args.maxSidePadding ?? 0.4);
  const required = fs * textWidthFactor;

  const marginAt = (s: number): number => {
    const W = SVGUITAR_VIEWBOX_WIDTH;
    const startX = W * s;
    const stringSpacing = (W - 2 * startX) / (n - 1);
    const padding = Math.max(
      stringSpacing / 5,
      (fingerRel * stringSpacing) / 2 + 5,
    );
    return startX - padding;
  };

  if (marginAt(maxS) < required) return maxS;

  let lo = 0.05;
  let hi = maxS;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (marginAt(mid) >= required) hi = mid;
    else lo = mid;
  }
  return hi;
}

export function patchChordSettingsForFretLabelReadability(
  chord: Chord,
  merged: Partial<ChordSettings>,
): Partial<ChordSettings> {
  const position = chord.position ?? merged.position ?? 1;
  if (position <= 1 || merged.noPosition) return {};

  const strings = merged.strings ?? 6;
  const fingerRel = merged.fingerSize ?? 0.65;
  const fs = merged.fretLabelFontSize ?? 38;
  const userPad = merged.sidePadding ?? 0.2;

  const minPad = minSidePaddingForFretLabelWidth({
    strings,
    fingerSizeRel: fingerRel,
    fretLabelFontSize: fs,
  });

  if (minPad <= userPad) return {};
  return { sidePadding: minPad };
}
