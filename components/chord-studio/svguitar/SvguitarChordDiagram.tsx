"use client";

import { useEffect, useMemo, useRef } from "react";
import { SVGuitarChord, type Chord, type ChordSettings } from "svguitar";
import { patchChordSettingsForFretLabelReadability } from "@/lib/svguitar/fretLabelReadability";

export type SvguitarSizePreset = "summary";

function settingsForPreset(preset: SvguitarSizePreset): ChordSettings {
  if (preset === "summary") {
    return {
      strings: 6,
      frets: 5,
      fixedDiagramPosition: true,
      // Match UG print-style compact geometry:
      // keep top labels tighter and reserve less lateral white space.
      fretSize: 1.3,
      sidePadding: 0.11,
      titleFontSize: 18,
      titleBottomMargin: 2,
      fretLabelFontSize: 18,
      fingerTextSize: 0,
      fingerStrokeWidth: 0.9,
      strokeWidth: 1.05,
      showFingerText: false,
      showBarreText: false,
      suppressFingersCoveredByBarre: true,
    } as ChordSettings;
  }
  return { fixedDiagramPosition: true } as ChordSettings;
}

export function SvguitarChordDiagram({
  chord,
  preset = "summary",
  settings,
  className,
  suppressInternalPositionLabel = false,
}: {
  chord: Chord;
  preset?: SvguitarSizePreset;
  settings?: Partial<ChordSettings>;
  className?: string;
  suppressInternalPositionLabel?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mergedSettings = useMemo(() => {
    const base = { ...settingsForPreset(preset), ...(settings ?? {}) };
    const readability = patchChordSettingsForFretLabelReadability(chord, base);
    const merged = { ...base, ...readability };
    if (suppressInternalPositionLabel) {
      merged.noPosition = true;
    }
    return merged;
  }, [preset, settings, chord, suppressInternalPositionLabel]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    host.innerHTML = "";
    try {
      const api = new SVGuitarChord(host);
      api.configure(mergedSettings as ChordSettings);
      api.chord(chord);
      api.draw();
    } catch {
      // svguitar can throw on invalid chord data; leave host empty
    }
  }, [chord, mergedSettings]);

  return <div ref={hostRef} className={className} />;
}
