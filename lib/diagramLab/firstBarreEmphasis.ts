import type { Chord, ChordSettings } from "svguitar";

export type FirstBarreEmphasis = {
  enabled: boolean;
  strokeWidthScale: number;
  fillOpacity: number; // 0..1
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function applyFirstBarreEmphasis(
  chord: Chord,
  settings: Partial<ChordSettings> | undefined,
  emphasis: FirstBarreEmphasis | undefined,
): Partial<ChordSettings> | undefined {
  if (!settings) return settings;
  if (!emphasis?.enabled) return settings;
  if (!("barres" in chord) || !Array.isArray((chord as Chord).barres)) return settings;
  if ((chord as Chord).barres.length === 0) return settings;

  const baseStroke = Number(settings.barreChordStrokeWidth ?? 1);
  const strokeWidthScale = Number.isFinite(emphasis.strokeWidthScale)
    ? clamp(emphasis.strokeWidthScale, 1, 3)
    : 1.6;
  const fillOpacity = Number.isFinite(emphasis.fillOpacity)
    ? clamp(emphasis.fillOpacity, 0.1, 1)
    : 0.9;

  const next: Partial<ChordSettings> = {
    ...settings,
    barreChordStrokeWidth: baseStroke * strokeWidthScale,
    barreChordFillEnabled: true,
  };

  const baseFill = String(settings.barreChordFillColor ?? "#111111");
  const alpha = Math.round(fillOpacity * 255)
    .toString(16)
    .padStart(2, "0");
  next.barreChordFillColor = `${baseFill}${alpha}`;
  return next;
}

