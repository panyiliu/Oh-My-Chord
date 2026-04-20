"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import type { ChordSettings } from "svguitar";
import { DiagramParamPanel } from "@/components/chord-studio/diagram-lab/DiagramParamPanel";
import { DiagramPreviewCard } from "@/components/chord-studio/diagram-lab/DiagramPreviewCard";
import { SvguitarChordDiagram } from "@/components/chord-studio/svguitar/SvguitarChordDiagram";
import { useChordCollection } from "@/lib/chordCollection/client";
import {
  chordCollectionShapeToSvguitar,
  describeChordCollectionVariant,
} from "@/lib/chordCollection/toSvguitarChord";
import {
  defaultDiagramLabState,
  type DiagramLabState,
} from "@/lib/diagramLab/diagramLabTypes";
import {
  loadDiagramLabState,
  saveDiagramLabState,
} from "@/lib/diagramLab/diagramLabStorage";
import {
  buildLabRawText,
  buildLiveSyncPayloadFromLab,
  buildPrintHrefFromLab,
} from "@/lib/diagramLab/diagramLabPrintSync";
import { saveDiagramLabLiveSyncPayload } from "@/lib/diagramLab/diagramLabLiveSync";
import { applyFirstBarreEmphasis } from "@/lib/diagramLab/firstBarreEmphasis";

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function DiagramLabPage() {
  const { data, error } = useChordCollection();
  const [state, setState] = useState<DiagramLabState>(defaultDiagramLabState);
  const [search, setSearch] = useState("");
  const [activeChord, setActiveChord] = useState<string>("");
  const [variantIndexByChord, setVariantIndexByChord] = useState<Record<string, number>>({});

  useEffect(() => {
    setState(loadDiagramLabState());
  }, []);

  useEffect(() => {
    saveDiagramLabState(state);
  }, [state]);

  const allChordNames = useMemo(() => {
    if (!data) return [];
    return Object.keys(data)
      .filter((name) => (data[name]?.length ?? 0) > 0)
      .sort((a, b) => a.localeCompare(b));
  }, [data]);

  const filteredChordNames = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allChordNames;
    return allChordNames.filter((name) => name.toLowerCase().includes(q));
  }, [allChordNames, search]);

  useEffect(() => {
    if (!filteredChordNames.length) {
      setActiveChord("");
      return;
    }
    if (!filteredChordNames.includes(activeChord)) {
      setActiveChord(filteredChordNames[0] ?? "");
    }
  }, [filteredChordNames, activeChord]);

  const activeShapes = activeChord && data ? data[activeChord] ?? [] : [];
  const activeVariantIndex = clamp(
    variantIndexByChord[activeChord] ?? 0,
    0,
    Math.max(0, activeShapes.length - 1),
  );
  const activeShape = activeShapes[activeVariantIndex];
  const activeChordSvg = useMemo(() => {
    if (!activeShape || !activeChord) return null;
    return chordCollectionShapeToSvguitar(activeChord, activeShape, 0);
  }, [activeChord, activeShape]);

  const summaryChordNames = useMemo(
    () => filteredChordNames.slice(0, clamp(state.ui.visibleCount, 1, 60)),
    [filteredChordNames, state.ui.visibleCount],
  );

  const rawText = useMemo(() => {
    const t = String(state.ui.rawTextOverride ?? "");
    if (t.trim() !== "" && state.ui.useRawTextOverride) return t;
    // UX: if user typed custom text but forgot to enable the toggle,
    // still prefer the custom text (toggle can be used to revert quickly).
    if (t.trim() !== "" && !state.ui.useRawTextOverride) return t;
    return buildLabRawText(summaryChordNames);
  }, [state.ui.useRawTextOverride, state.ui.rawTextOverride, summaryChordNames]);
  const printHref = useMemo(
    () =>
      buildPrintHrefFromLab(
        state,
        activeChord || "lab",
        state.ui.metaTitle,
        state.ui.metaArtist,
        rawText,
      ),
    [state, activeChord, rawText],
  );

  useEffect(() => {
    const payload = buildLiveSyncPayloadFromLab(
      state,
      activeChord || "lab",
      state.ui.metaTitle,
      state.ui.metaArtist,
      rawText,
    );
    saveDiagramLabLiveSyncPayload(payload);
  }, [state, activeChord, rawText]);

  const patchChordSettings = (patch: Partial<ChordSettings>) => {
    setState((prev) => {
      const nextChord = { ...prev.chordSettings, ...patch };
      const nextUi =
        patch.fretLabelFontSize != null
          ? {
              ...prev.ui,
              summaryFretLabelFontSize: Math.round(Number(patch.fretLabelFontSize)),
            }
          : prev.ui;
      return { ...prev, chordSettings: nextChord, ui: nextUi };
    });
  };

  const patchUi = (patch: Partial<DiagramLabState["ui"]>) => {
    setState((prev) => ({
      ...prev,
      ui: { ...prev.ui, ...patch },
    }));
  };

  const rotateActiveVariant = (offset: number) => {
    if (!activeChord || activeShapes.length === 0) return;
    setVariantIndexByChord((prev) => {
      const cur = prev[activeChord] ?? 0;
      const next = (cur + offset + activeShapes.length) % activeShapes.length;
      return { ...prev, [activeChord]: next };
    });
  };

  const copyJson = async () => {
    const payload = JSON.stringify(state, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      alert("参数JSON已复制到剪贴板。");
    } catch {
      alert("复制失败，请手动复制。");
    }
  };

  const copyPrintLink = async () => {
    try {
      await navigator.clipboard.writeText(printHref);
      alert("打印链接已复制到剪贴板。");
    } catch {
      alert("复制失败，请手动复制链接。");
    }
  };

  const applyFirstBarre = (
    chord: ReturnType<typeof chordCollectionShapeToSvguitar>,
    settings: Partial<ChordSettings>,
  ) => {
    const nextSettings =
      applyFirstBarreEmphasis(chord, settings, {
        enabled: state.ui.firstBarreEmphasisEnabled,
        strokeWidthScale: state.ui.firstBarreStrokeWidthScale,
        fillOpacity: state.ui.firstBarreFillOpacity,
      }) ?? settings;
    return { chord, settings: nextSettings };
  };

  const summaryStyle: CSSProperties = {
    ["--diagram-lab-summary-cols" as string]: String(clamp(state.ui.summaryCols, 2, 12)),
    ["--diagram-lab-summary-height" as string]: `${clamp(
      state.ui.chartHeight,
      64,
      220,
    )}px`,
    ["--diagram-lab-card-min-width" as string]: `${clamp(state.ui.cardMinWidth, 90, 260)}px`,
  };

  return (
    <main className="diagram-lab-root">
      <header className="diagram-lab-topbar">
        <div>
          <h1>指法图参数实验室</h1>
          <p>独立调参页：不影响当前打印预览，支持本地持久化与 JSON 复制。</p>
        </div>
        <div className="diagram-lab-topbar-actions">
          <Link href="/" className="diagram-lab-link-btn">
            返回主页
          </Link>
          <a href={printHref} target="_blank" rel="noreferrer" className="diagram-lab-link-btn">
            去打印页（实时联动）
          </a>
          <Link href={printHref} className="diagram-lab-link-btn">
            当前页打开打印
          </Link>
        </div>
      </header>

      <div className="diagram-lab-layout">
        <section className="diagram-lab-workspace">
          <section className="diagram-lab-workspace-toolbar">
            <label>
              搜索和弦
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索和弦，如 C、F#m、Bb"
              />
            </label>
            <label>
              当前和弦
              <select
                value={activeChord}
                onChange={(e) => setActiveChord(e.target.value)}
              >
                {filteredChordNames.length === 0 ? <option value="">无可用和弦</option> : null}
                {filteredChordNames.map((name) => (
                  <option key={name} value={name}>
                    {name} ({data?.[name]?.length ?? 0})
                  </option>
                ))}
              </select>
            </label>
            <p>
              当前筛选后数量：{filteredChordNames.length}
            </p>
          </section>
          {error ? <p className="diagram-lab-error">和弦库加载失败：{error}</p> : null}
          <section className="diagram-lab-center">
          {state.ui.showMeta ? (
            <div className="diagram-lab-print-meta">
              <h2>{state.ui.metaTitle}</h2>
              <p>{state.ui.metaArtist}</p>
            </div>
          ) : null}
          {activeChordSvg && activeChord ? (
            (() => {
              const enhanced = applyFirstBarre(activeChordSvg, state.chordSettings);
              return (
            <DiagramPreviewCard
              chordName={activeChord}
              chord={enhanced.chord}
              variantText={`${activeVariantIndex + 1}/${Math.max(1, activeShapes.length)} · ${describeChordCollectionVariant(activeShape)}`}
              chordSettings={enhanced.settings}
              ui={state.ui}
              onPrev={() => rotateActiveVariant(-1)}
              onNext={() => rotateActiveVariant(1)}
            />
              );
            })()
          ) : (
            <div className="diagram-lab-empty">暂无可预览的和弦。</div>
          )}

          <section className="diagram-lab-summary" style={summaryStyle}>
            {summaryChordNames.map((name) => {
              const shapes = data?.[name] ?? [];
              if (shapes.length === 0) return null;
              const idx = clamp(variantIndexByChord[name] ?? 0, 0, shapes.length - 1);
              const shape = shapes[idx];
              if (!shape) return null;
              const chord = chordCollectionShapeToSvguitar(name, shape, 0);
              const summaryFretPx = Math.round(
                Number(
                  state.chordSettings.fretLabelFontSize ??
                    state.ui.summaryFretLabelFontSize,
                ),
              );
              const summarySettings: Partial<ChordSettings> = {
                ...state.chordSettings,
                fretLabelFontSize: summaryFretPx,
                noPosition: !state.ui.showSummaryPosition,
              };
              const enhanced = applyFirstBarre(chord, summarySettings);
              return (
                <article
                  key={name}
                  className={`diagram-lab-summary-item ${state.ui.showCardBackground ? "" : "diagram-lab-summary-item--plain"}`.trim()}
                >
                  <div className="diagram-lab-summary-title">
                    {name} <span>{idx + 1}/{shapes.length}</span>
                  </div>
                  <div className="diagram-lab-summary-diagram">
                    <SvguitarChordDiagram
                      chord={enhanced.chord}
                      preset="summary"
                      className="diagram-lab-summary-svg"
                      settings={enhanced.settings}
                    />
                  </div>
                </article>
              );
            })}
          </section>
          </section>
        </section>

        <DiagramParamPanel
          state={state}
          onPatchChordSettings={patchChordSettings}
          onPatchUi={patchUi}
          onReset={() => setState(defaultDiagramLabState)}
          onCopyJson={copyJson}
          printHref={printHref}
          onCopyPrintLink={copyPrintLink}
        />
      </div>
    </main>
  );
}
