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

function maxFretLabelFontSizeForSidePadding(args: {
  strings: number;
  fingerSizeRel: number;
  sidePadding: number;
  textWidthFactor?: number;
}): number {
  const n = Math.max(2, Math.floor(args.strings));
  const fingerRel = Math.max(0.05, args.fingerSizeRel);
  const s = Math.max(0.01, Math.min(0.48, args.sidePadding));
  const textWidthFactor = args.textWidthFactor ?? 1.65;
  const W = SVGUITAR_VIEWBOX_WIDTH;
  const startX = W * s;
  const stringSpacing = (W - 2 * startX) / (n - 1);
  const padding = Math.max(
    stringSpacing / 5,
    (fingerRel * stringSpacing) / 2 + 5,
  );
  const margin = Math.max(0, startX - padding);
  return margin / textWidthFactor;
}

export function patchChordSettingsForFretLabelReadability(
  chord: Chord,
  merged: Partial<ChordSettings>,
): Partial<ChordSettings> {
  const position = chord.position ?? merged.position ?? 1;
  if (position <= 1 || merged.noPosition) return {};
  /**
   * Keep fret-label size fully controlled by user input.
   * We intentionally avoid coupling fretLabelFontSize with sidePadding/diagram geometry,
   * so enlarging the fret label never shrinks the chord neck itself.
   */
  return {};
}
