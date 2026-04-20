"use client";

import type { CSSProperties } from "react";
import type { Chord, ChordSettings } from "svguitar";
import { SvguitarChordDiagram } from "@/components/chord-studio/svguitar/SvguitarChordDiagram";
import type { DiagramLabUiSettings } from "@/lib/diagramLab/diagramLabTypes";

function navGlyph(dir: "prev" | "next", glyph: DiagramLabUiSettings["navArrowGlyph"]) {
  if (glyph === "triangle") return dir === "prev" ? "◀" : "▶";
  return dir === "prev" ? "‹" : "›";
}

export function DiagramPreviewCard({
  chordName,
  chord,
  variantText,
  chordSettings,
  ui,
  onPrev,
  onNext,
}: {
  chordName: string;
  chord: Chord;
  variantText: string;
  chordSettings: Partial<ChordSettings>;
  ui: DiagramLabUiSettings;
  onPrev: () => void;
  onNext: () => void;
}) {
  const cardVars = {
    ["--diagram-lab-shadow-opacity" as string]: String(ui.cardShadowOpacity),
    ["--diagram-lab-shadow-blur" as string]: `${ui.cardShadowBlur}px`,
    ["--diagram-lab-shadow-offset-y" as string]: `${ui.cardShadowOffsetY}px`,
    ["--diagram-lab-arrow-size" as string]: `${ui.navArrowSize}px`,
    ["--diagram-lab-arrow-radius" as string]: `${ui.navArrowRadius}px`,
    ["--diagram-lab-arrow-border-width" as string]: `${ui.navArrowBorderWidth}px`,
    ["--diagram-lab-arrow-opacity" as string]: String(ui.navArrowOpacity),
    ["--diagram-lab-diagram-width" as string]: `${ui.diagramWidthPx}px`,
    ["--diagram-lab-diagram-height" as string]: `${ui.diagramHeightPx}px`,
  } as CSSProperties;

  return (
    <section
      className={`diagram-lab-preview-card ${ui.showCardBackground ? "" : "diagram-lab-preview-card--plain"}`.trim()}
      style={cardVars}
    >
      <header className="diagram-lab-preview-header">
        <h2>{chordName}</h2>
        <span>{variantText}</span>
      </header>
      <div className="diagram-lab-preview-diagram">
        <SvguitarChordDiagram
          chord={chord}
          preset="summary"
          className="diagram-lab-preview-svg"
          settings={chordSettings}
        />
      </div>
      <footer className="diagram-lab-preview-footer">
        <button
          type="button"
          className="diagram-lab-arrow-btn"
          onClick={onPrev}
          aria-label={`${chordName} 上一个变体`}
        >
          {navGlyph("prev", ui.navArrowGlyph)}
        </button>
        <button
          type="button"
          className="diagram-lab-arrow-btn"
          onClick={onNext}
          aria-label={`${chordName} 下一个变体`}
        >
          {navGlyph("next", ui.navArrowGlyph)}
        </button>
      </footer>
    </section>
  );
}
