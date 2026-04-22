"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { ChordSettings } from "svguitar";
import type { UgUnit } from "@/lib/layout/ugTypes";
import {
  MINIMAL_CHORD_SHAPES,
  normalizeChordKey,
} from "@/components/chord-studio/svguitar/minimalChordShapes";
import { SvguitarChordDiagram } from "@/components/chord-studio/svguitar/SvguitarChordDiagram";
import { useChordCollection } from "@/lib/chordCollection/client";
import {
  chordCollectionShapeToSvguitar,
} from "@/lib/chordCollection/toSvguitarChord";
import {
  applyFirstBarreEmphasis,
  type FirstBarreEmphasis,
} from "@/lib/diagramLab/firstBarreEmphasis";

function uniqueChordsFromUnits(units: UgUnit[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of units) {
    if (u.kind !== "CMdAe") continue;
    for (const tok of u.chordLine) {
      if (tok.type !== "chord") continue;
      const key = normalizeChordKey(tok.value);
      if (!key) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

function navGlyph(dir: "prev" | "next", glyph: "angle" | "triangle" = "angle") {
  if (glyph === "triangle") return dir === "prev" ? "◀" : "▶";
  return dir === "prev" ? "‹" : "›";
}

const MIN_FRET_LABEL_FONT_SIZE_PX = 8;
const MAX_FRET_LABEL_FONT_SIZE_PX = 120;

function clampFretLabelFontSizePx(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 18;
  return Math.max(
    MIN_FRET_LABEL_FONT_SIZE_PX,
    Math.min(MAX_FRET_LABEL_FONT_SIZE_PX, Math.round(n)),
  );
}

export function ChordDiagramSummary({
  units,
  show,
  diagramSettings,
  layout,
  deterministicLayout,
  firstBarreEmphasis,
}: {
  units: UgUnit[];
  show: boolean;
  diagramSettings?: Partial<ChordSettings>;
  layout?: {
    cols?: number;
    svgHeightPx?: number;
    svgWidthPx?: number;
    cardHeightPx?: number;
    cardMinWidthPx?: number;
    navArrowSizePx?: number;
    navArrowRadiusPx?: number;
    navArrowBorderWidthPx?: number;
    navArrowOpacity?: number;
    navArrowGlyph?: "angle" | "triangle";
    cardShadowOpacity?: number;
    cardShadowBlurPx?: number;
    cardShadowOffsetYPx?: number;
    cardEnabled?: boolean;
    titleDiagramGapPx?: number;
    diagramFooterGapPx?: number;
    cardGapPx?: number;
    fretLabelOffsetXPx?: number;
    fretLabelLaneWidthPx?: number;
  };
  deterministicLayout?: {
    contentWidthPx: number;
    chordCount: number;
    maxCols: number;
    gapPx: number;
    minCardWidthPx: number;
    resolvedCols: number;
    resolvedCardWidthPx: number;
  };
  firstBarreEmphasis?: FirstBarreEmphasis;
}) {
  const chords = useMemo(() => uniqueChordsFromUnits(units), [units]);
  const { data: chordCollection, error } = useChordCollection();
  const [variantIndexByChord, setVariantIndexByChord] = useState<Record<string, number>>({});
  const [navDirByChord, setNavDirByChord] = useState<Record<string, "prev" | "next">>({});
  const clearTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    setVariantIndexByChord((prev) => {
      const next: Record<string, number> = {};
      for (const c of chords) {
        next[c] = prev[c] ?? 0;
      }
      return next;
    });
  }, [chords]);
  if (!show) return null;
  if (chords.length === 0) return null;

  const vars: CSSProperties = {
    ["--chord-diagram-summary-fret-label-lane-w" as string]: `${Math.max(
      10,
      Math.min(80, Math.round(Number(layout?.fretLabelLaneWidthPx ?? 18))),
    )}px`,
    ["--chord-diagram-summary-fret-label-offset-x" as string]: `${Math.max(
      -48,
      Math.min(48, Math.round(Number(layout?.fretLabelOffsetXPx ?? 0))),
    )}px`,
    ...(layout?.cols != null
      ? { ["--chord-diagram-summary-cols" as string]: String(layout.cols) }
      : null),
    ...(layout?.svgHeightPx != null
      ? { ["--chord-diagram-summary-svg-h" as string]: `${layout.svgHeightPx}px` }
      : null),
    ...(layout?.svgWidthPx != null
      ? { ["--chord-diagram-summary-svg-w" as string]: `${layout.svgWidthPx}px` }
      : null),
    ...(layout?.cardHeightPx != null
      ? { ["--chord-diagram-summary-card-h" as string]: `${layout.cardHeightPx}px` }
      : null),
    ...(layout?.cardMinWidthPx != null
      ? { ["--chord-diagram-summary-card-min-w" as string]: `${layout.cardMinWidthPx}px` }
      : null),
    ...(layout?.navArrowSizePx != null
      ? { ["--chord-diagram-summary-nav-size" as string]: `${layout.navArrowSizePx}px` }
      : null),
    ...(layout?.navArrowRadiusPx != null
      ? { ["--chord-diagram-summary-nav-radius" as string]: `${layout.navArrowRadiusPx}px` }
      : null),
    ...(layout?.navArrowBorderWidthPx != null
      ? { ["--chord-diagram-summary-nav-border-w" as string]: `${layout.navArrowBorderWidthPx}px` }
      : null),
    ...(layout?.navArrowOpacity != null
      ? { ["--chord-diagram-summary-nav-opacity" as string]: String(layout.navArrowOpacity) }
      : null),
    ...(layout?.cardEnabled != null
      ? {
          ["--chord-diagram-summary-card-border-w" as string]: layout.cardEnabled ? "1px" : "0px",
          ["--chord-diagram-summary-card-bg" as string]: layout.cardEnabled ? "#fff" : "transparent",
          ["--chord-diagram-summary-card-radius" as string]: layout.cardEnabled ? "3px" : "0px",
          ["--chord-diagram-summary-card-padding" as string]: layout.cardEnabled ? "3px 3px 2px" : "0px",
        }
      : null),
    ...(layout?.cardShadowOpacity != null
      ? { ["--chord-diagram-summary-shadow-opacity" as string]: String(layout.cardShadowOpacity) }
      : null),
    ...(layout?.cardShadowBlurPx != null
      ? { ["--chord-diagram-summary-shadow-blur" as string]: `${layout.cardShadowBlurPx}px` }
      : null),
    ...(layout?.cardShadowOffsetYPx != null
      ? { ["--chord-diagram-summary-shadow-offset-y" as string]: `${layout.cardShadowOffsetYPx}px` }
      : null),
    ...(layout?.titleDiagramGapPx != null
      ? {
          ["--chord-diagram-summary-title-gap" as string]: `${layout.titleDiagramGapPx}px`,
        }
      : null),
    ...(layout?.diagramFooterGapPx != null
      ? {
          ["--chord-diagram-summary-footer-gap" as string]: `${layout.diagramFooterGapPx}px`,
        }
      : null),
    ...(layout?.cardGapPx != null
      ? {
          ["--chord-diagram-summary-gap" as string]: `${layout.cardGapPx}px`,
        }
      : null),
    ...(deterministicLayout
      ? {
          ["--chord-diagram-summary-cols-resolved" as string]: String(
            deterministicLayout.resolvedCols,
          ),
          ["--chord-diagram-summary-card-w" as string]: `${deterministicLayout.resolvedCardWidthPx}px`,
        }
      : null),
  };
  const plainMode = layout?.cardEnabled === false;
  const compactTitleGap = (layout?.titleDiagramGapPx ?? -1) === 0;
  const deterministicMode = Boolean(deterministicLayout);

  return (
    <section
      className={`chord-diagram-summary ${plainMode ? "chord-diagram-summary--plain" : ""} ${
        compactTitleGap ? "chord-diagram-summary--title-gap-zero" : ""
      } ${deterministicMode ? "chord-diagram-summary--deterministic" : ""}`.trim()}
      aria-label="和弦指法汇总"
      data-chord-diagram-summary="1"
      style={vars}
    >
      {chords.map((name) => {
        const shapes = chordCollection?.[name];
        const shapeCount = shapes?.length ?? 0;
        const currentIndex = Math.max(0, Math.min((variantIndexByChord[name] ?? 0), Math.max(0, shapeCount - 1)));
        const selectedShape = shapeCount > 0 ? shapes?.[currentIndex] : undefined;
        const minimal = MINIMAL_CHORD_SHAPES[name]?.[0];
        const chord =
          selectedShape != null
            ? chordCollectionShapeToSvguitar(name, selectedShape, 0)
            : minimal?.chord;
        if (!chord) {
          return (
            <div key={name} className="chord-diagram-summary-item chord-diagram-summary-item--missing">
              <div className="chord-diagram-summary-missing-title">{name}</div>
              <div className="chord-diagram-summary-missing-sub">
                {error ? "指法库加载失败" : "暂无指法"}
              </div>
            </div>
          );
        }
        const position = chord.position ?? diagramSettings?.position ?? 1;
        const showFretLabel = !diagramSettings?.noPosition && position > 1;
        const fretLabelFontSizePx = clampFretLabelFontSizePx(diagramSettings?.fretLabelFontSize);
        return (
          <div
            key={name}
            className={`chord-diagram-summary-item ${plainMode ? "chord-diagram-summary-item--plain" : ""}`.trim()}
            data-nav-dir={navDirByChord[name] ?? undefined}
          >
            <div className="chord-diagram-summary-header">
              <div className="chord-diagram-summary-title" title={name}>
                {name}
              </div>
            </div>
            <div className="chord-diagram-summary-diagram-wrap">
              {showFretLabel ? (
                <span
                  className="chord-diagram-summary-fret-label"
                  style={{ fontSize: `${fretLabelFontSizePx}px` }}
                >
                  {position}
                </span>
              ) : null}
              <SvguitarChordDiagram
                chord={{ ...chord, title: "" }}
                preset="summary"
                className="chord-diagram-summary-svg"
                settings={applyFirstBarreEmphasis(chord, diagramSettings, firstBarreEmphasis)}
                suppressInternalPositionLabel
              />
            </div>
            <div className="chord-diagram-summary-footer">
              <div className="chord-diagram-summary-footer-inner">
                <button
                  type="button"
                  className="chord-diagram-summary-nav-btn"
                  aria-label={`${name} 上一个变体`}
                  disabled={shapeCount <= 1}
                  onClick={() => {
                    if (shapeCount <= 1) return;
                    setNavDirByChord((prev) => ({ ...prev, [name]: "prev" }));
                    const cur = clearTimersRef.current[name];
                    if (cur) window.clearTimeout(cur);
                    clearTimersRef.current[name] = window.setTimeout(() => {
                      setNavDirByChord((prev) => {
                        if (prev[name] !== "prev") return prev;
                        const next = { ...prev };
                        delete next[name];
                        return next;
                      });
                    }, 220);
                    setVariantIndexByChord((prev) => ({
                      ...prev,
                      [name]: ((prev[name] ?? 0) - 1 + shapeCount) % shapeCount,
                    }));
                  }}
                >
                  {navGlyph("prev", layout?.navArrowGlyph)}
                </button>
                <span className="chord-diagram-summary-index">
                  {Math.min(currentIndex + 1, Math.max(1, shapeCount))}/{Math.max(1, shapeCount)}
                </span>
                <button
                  type="button"
                  className="chord-diagram-summary-nav-btn"
                  aria-label={`${name} 下一个变体`}
                  disabled={shapeCount <= 1}
                  onClick={() => {
                    if (shapeCount <= 1) return;
                    setNavDirByChord((prev) => ({ ...prev, [name]: "next" }));
                    const cur = clearTimersRef.current[name];
                    if (cur) window.clearTimeout(cur);
                    clearTimersRef.current[name] = window.setTimeout(() => {
                      setNavDirByChord((prev) => {
                        if (prev[name] !== "next") return prev;
                        const next = { ...prev };
                        delete next[name];
                        return next;
                      });
                    }, 220);
                    setVariantIndexByChord((prev) => ({
                      ...prev,
                      [name]: ((prev[name] ?? 0) + 1) % shapeCount,
                    }));
                  }}
                >
                  {navGlyph("next", layout?.navArrowGlyph)}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

