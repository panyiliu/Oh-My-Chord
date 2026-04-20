"use client";

import { useEffect, useMemo, useState } from "react";
import { FONT_FAMILY_PRESETS } from "@/lib/chordFontPresets";
import { type PrintPaperSize } from "@/lib/printPaper";
import { defaultStyleConfig, type Song, type StyleConfig } from "@/lib/types";
import { useStudioStore } from "@/store/useStudioStore";

export type PrintLayoutControls = {
  showMeta: boolean;
  setShowMeta: (v: boolean) => void;
  showChordDiagrams?: boolean;
  setShowChordDiagrams?: (v: boolean) => void;
  fontStep: number;
  decFont: () => void;
  incFont: () => void;
  fontStepMin: number;
  fontStepMax: number;
  paper?: PrintPaperSize;
  setPaper?: (v: PrintPaperSize) => void;
  /** 类名 `score-two-column-mode`；栏间距由内联 `column-gap`（`twoColumnGapEm`）控制 */
  twoColumnMode: boolean;
  setTwoColumnMode: (v: boolean) => void;
  /** 仅独立打印页传入：双栏中间距（`em`） */
  twoColumnGapEm?: number;
  setTwoColumnGapEm?: (v: number) => void;
  /** 独立打印页（新标签），与 Ultimate Guitar `/tab/print` 同类体验 */
  printPageHref?: string;
  /** 当前为 `/print/` 路由侧栏时用于底部说明文案 */
  printView?: boolean;
  /** 编辑页可关闭“双栏”切换入口，但仍保留数据字段兼容 */
  showTwoColumnToggle?: boolean;
  /** 打印页指法图临时参数 */
  summaryFretLabelFontSize?: number;
  setSummaryFretLabelFontSize?: (v: number) => void;
  /** 指法图汇总区：把位标签横向偏移（px，负值更靠近和弦图） */
  summaryFretLabelOffsetXPx?: number;
  setSummaryFretLabelOffsetXPx?: (v: number) => void;
  /** 指法图汇总区：把位标签预留槽宽（px） */
  summaryFretLabelLaneWidthPx?: number;
  setSummaryFretLabelLaneWidthPx?: (v: number) => void;
  summaryTitleFontSize?: number;
  setSummaryTitleFontSize?: (v: number) => void;
  /** 指法图汇总区：每行列数（上限由 UI 控制） */
  summaryDiagramCols?: number;
  setSummaryDiagramCols?: (v: number) => void;
  /** 指法图汇总区：SVG 固定高度（px），用于整体放大/缩小（含把位 FR 标签） */
  summaryDiagramSvgHeightPx?: number;
  setSummaryDiagramSvgHeightPx?: (v: number) => void;
  /** 指法图汇总区：SVG 固定宽度（px） */
  summaryDiagramSvgWidthPx?: number;
  setSummaryDiagramSvgWidthPx?: (v: number) => void;
  /** 指法图汇总区：和弦名与指法图间距（px） */
  summaryTitleDiagramGapPx?: number;
  setSummaryTitleDiagramGapPx?: (v: number) => void;
  /** 指法图汇总区：指法图与底部变体 ‹ › 间距（px） */
  summaryDiagramFooterGapPx?: number;
  setSummaryDiagramFooterGapPx?: (v: number) => void;
  /** 指法图汇总区：和弦卡片间距（px） */
  summaryCardGapPx?: number;
  setSummaryCardGapPx?: (v: number) => void;
  /** 指法图汇总区：卡片最小宽（px） */
  summaryCardMinWidthPx?: number;
  setSummaryCardMinWidthPx?: (v: number) => void;
  /** 指法图汇总区：变体左右按钮尺寸（px） */
  summaryNavArrowSizePx?: number;
  setSummaryNavArrowSizePx?: (v: number) => void;
  /** 指法图汇总区：变体左右按钮圆角（px） */
  summaryNavArrowRadiusPx?: number;
  setSummaryNavArrowRadiusPx?: (v: number) => void;
  /** 指法图汇总区：变体左右按钮边框宽（px） */
  summaryNavArrowBorderWidthPx?: number;
  setSummaryNavArrowBorderWidthPx?: (v: number) => void;
  /** 指法图汇总区：变体左右按钮透明度 */
  summaryNavArrowOpacity?: number;
  setSummaryNavArrowOpacity?: (v: number) => void;
  /** 指法图汇总区：变体左右按钮符号 */
  summaryNavArrowGlyph?: "angle" | "triangle";
  setSummaryNavArrowGlyph?: (v: "angle" | "triangle") => void;
  /** 首横按强调（预览/打印汇总区生效） */
  firstBarreEmphasisEnabled?: boolean;
  setFirstBarreEmphasisEnabled?: (v: boolean) => void;
  firstBarreStrokeWidthScale?: number;
  setFirstBarreStrokeWidthScale?: (v: number) => void;
  firstBarreFillOpacity?: number;
  setFirstBarreFillOpacity?: (v: number) => void;
  /** 汇总区卡片开关（关闭后进入纯图模式） */
  summaryCardEnabled?: boolean;
  setSummaryCardEnabled?: (v: boolean) => void;
  /** 指法图风格（SVGuitar） */
  summaryDiagramStyle?: "normal" | "handdrawn";
  setSummaryDiagramStyle?: (v: "normal" | "handdrawn") => void;
};

export type TransposeControls = {
  offset: number;
  dec: () => void;
  inc: () => void;
  reset: () => void;
};

function patchStyle(base: StyleConfig, patch: Partial<StyleConfig>): StyleConfig {
  return { ...base, ...patch };
}

function hasStylePatchChange(base: StyleConfig, patch: Partial<StyleConfig>): boolean {
  for (const [k, v] of Object.entries(patch) as [keyof StyleConfig, StyleConfig[keyof StyleConfig]][]) {
    if (base[k] !== v) return true;
  }
  return false;
}

function FontFamilySelect({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const presetValues = new Set(FONT_FAMILY_PRESETS.map((p) => p.value));
  const inList = presetValues.has(value);
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="cs-control mt-1 w-full text-xs text-stone-800 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
    >
      {!inList ? (
        <option value={value}>当前字体（自定义）</option>
      ) : null}
      {FONT_FAMILY_PRESETS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function TextIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
      <path
        d="M4 5h12M10 5v10M7.2 15h5.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ColumnsIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
      <rect x="3.5" y="4" width="5.5" height="12" rx="1" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="11" y="4" width="5.5" height="12" rx="1" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function ChordDiagramIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
      <path
        d="M6 4.5h8M6 15.5h8M7.2 6.2v7.6M10 6.2v7.6M12.8 6.2v7.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="8.6" cy="9" r="1.05" fill="currentColor" opacity="0.9" />
      <circle cx="11.4" cy="11.2" r="1.05" fill="currentColor" opacity="0.75" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
      <path d="M5 10h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
      <path d="M10 5v10M5 10h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function StylePanel({
  songId,
  songOverride,
  embedded,
  printControls,
  transposeControls,
  onStyleChange,
  showColumnControls = true,
}: {
  songId: string;
  /** 当 store 尚未包含该 songId（如 snapshot 打印页）时的回退数据源 */
  songOverride?: Song;
  /** 嵌入编辑器右栏时为 true；由外层容器滚动，内层不再套一层 overflow */
  embedded?: boolean;
  /** 打印前预览与排版（仅编辑器内传入） */
  printControls?: PrintLayoutControls;
  /** 编辑器右栏里的移调控制 */
  transposeControls?: TransposeControls;
  /** 可选：外部接管样式写入（例如 /print snapshot 页面） */
  onStyleChange?: (nextStyle: StyleConfig) => void;
  /** 为 false 时隐藏「分栏」区块（栏数仅在独立打印页等处调整） */
  showColumnControls?: boolean;
}) {
  const songFromStore = useStudioStore((s) => s.songs.find((x) => x.id === songId));
  const song = songFromStore ?? songOverride;
  const upsert = useStudioStore((s) => s.upsertSong);

  const st = useMemo(() => ({ ...defaultStyleConfig(), ...(song?.style ?? {}) }), [song]);
  const [draftChordColor, setDraftChordColor] = useState(st.chordColor);
  const effectiveChordColor = useMemo(
    () => draftChordColor || st.chordColor,
    [draftChordColor, st.chordColor],
  );
  useEffect(() => {
    setDraftChordColor(st.chordColor);
  }, [st.chordColor]);
  const update = (patch: Partial<StyleConfig>) => {
    if (!song) return;
    if (!hasStylePatchChange(st, patch)) return;
    const nextStyle = patchStyle(st, patch);
    if (onStyleChange) {
      onStyleChange(nextStyle);
      return;
    }
    upsert({
      ...song,
      style: nextStyle,
      updatedAt: Date.now(),
    });
  };
  /**
   * UG paired-lines alignment contract: lyric/chord/section must share the same
   * mono width model to keep anchors stable across preview/print/PDF.
   *
   * We keep individual fields in StyleConfig for compatibility, but when user
   * picks the score mono family we sync all three.
   */
  const updateScoreMonoFamily = (family: string) => {
    update({
      chordFontFamily: family,
      lyricFontFamily: family,
      sectionFontFamily: family,
    });
  };
  const updateUnifiedFontSize = (next: number) => {
    update({
      lyricFontSize: next,
      chordFontSize: next,
      sectionFontSize: next,
    });
  };

  const bodyClass = embedded
    ? "space-y-5 px-4 py-4 text-sm"
    : "flex-1 space-y-5 overflow-y-auto px-4 py-4 text-sm";
  const widthAffectingControlsLocked = !printControls?.printView;
  const lyricFontSizeLocked = false;
  const canShowPreviewToggles =
    !!printControls && (!embedded || printControls.printView === true);

  const Root = embedded ? "div" : "aside";
  if (!song) return null;
  return (
    <Root
      className={`chord-studio-print-settings-panel panel-slide flex w-full shrink-0 flex-col border-[var(--hair)] bg-[color-mix(in_oklab,var(--surface)_94%,transparent)] lg:w-[260px] lg:border-l ${
        embedded ? "border-t-0" : "border-t lg:border-t-0"
      }`}
    >
      <div className="border-b border-[var(--hair)] px-4 py-3">
        <h2 className="cs-font-display text-lg font-semibold text-[var(--ink)]">
          样式
        </h2>
        <p className="text-xs text-[var(--muted)]">实时生效</p>
      </div>

      <div className={bodyClass}>
        {printControls && printControls.printView ? (
          <section className="cs-section rounded-xl border border-[var(--hair)]/80 bg-white/70 p-3 dark:bg-stone-900/40">
            <div className="flex flex-wrap items-center gap-2">
              <div className="cs-segment min-w-[12rem] flex-1">
                <button
                  type="button"
                  data-active={printControls.showMeta}
                  title="标题显示"
                  aria-label="标题显示"
                  onClick={() => printControls.setShowMeta(!printControls.showMeta)}
                >
                  <TextIcon />
                  标题
                </button>
                <button
                  type="button"
                  data-active={!!printControls.showChordDiagrams}
                  title="指法图显示"
                  aria-label="指法图显示"
                  onClick={() =>
                    printControls.setShowChordDiagrams?.(!printControls.showChordDiagrams)
                  }
                >
                  <ChordDiagramIcon />
                  指法图
                </button>
                {printControls.showTwoColumnToggle !== false ? (
                  <button
                    type="button"
                    data-active={printControls.twoColumnMode}
                    title="双栏显示"
                    aria-label="双栏显示"
                    onClick={() => printControls.setTwoColumnMode(!printControls.twoColumnMode)}
                  >
                    <ColumnsIcon />
                    双栏
                  </button>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  字体大小
                </span>
                <button
                  type="button"
                  title="减小字体"
                  aria-label="减小字体"
                  disabled={printControls.fontStep <= printControls.fontStepMin}
                  onClick={printControls.decFont}
                  className="cs-btn cs-btn-secondary cs-icon-btn h-auto rounded-lg px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <MinusIcon />
                </button>
                <button
                  type="button"
                  title="增大字体"
                  aria-label="增大字体"
                  disabled={printControls.fontStep >= printControls.fontStepMax}
                  onClick={printControls.incFont}
                  className="cs-btn cs-btn-secondary cs-icon-btn h-auto rounded-lg px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <PlusIcon />
                </button>
              </div>
            </div>
            <div className="mt-3 border-t border-[var(--hair)]/70 pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                指法图参数（临时）
              </p>
              <label className="mb-2 block text-xs text-stone-600">
                风格
                <select
                  value={printControls.summaryDiagramStyle ?? "normal"}
                  onChange={(e) =>
                    printControls.setSummaryDiagramStyle?.(
                      e.target.value === "handdrawn" ? "handdrawn" : "normal",
                    )
                  }
                  className="cs-control mt-1 w-full text-xs"
                >
                  <option value="normal">NORMAL</option>
                  <option value="handdrawn">HANDWRITTEN</option>
                </select>
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                每行列数 {Math.round(printControls.summaryDiagramCols ?? 10)}
                <input
                  type="range"
                  min={4}
                  max={10}
                  step={1}
                  value={Math.round(printControls.summaryDiagramCols ?? 10)}
                  onChange={(e) =>
                    printControls.setSummaryDiagramCols?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                图宽 {Math.round(printControls.summaryDiagramSvgWidthPx ?? 128)}px
                <input
                  type="range"
                  min={84}
                  max={220}
                  step={1}
                  value={Math.round(printControls.summaryDiagramSvgWidthPx ?? 128)}
                  onChange={(e) =>
                    printControls.setSummaryDiagramSvgWidthPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                图高度 {Math.round(printControls.summaryDiagramSvgHeightPx ?? 96)}px
                <input
                  type="range"
                  min={72}
                  max={220}
                  step={1}
                  value={Math.round(printControls.summaryDiagramSvgHeightPx ?? 96)}
                  onChange={(e) =>
                    printControls.setSummaryDiagramSvgHeightPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                和弦名与图间距 {Math.round(printControls.summaryTitleDiagramGapPx ?? 4)}px
                <input
                  type="range"
                  min={0}
                  max={32}
                  step={1}
                  value={Math.round(printControls.summaryTitleDiagramGapPx ?? 4)}
                  onChange={(e) =>
                    printControls.setSummaryTitleDiagramGapPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                变体按钮与图间距 {Math.round(printControls.summaryDiagramFooterGapPx ?? 6)}px
                <input
                  type="range"
                  min={-12}
                  max={48}
                  step={1}
                  value={Math.round(printControls.summaryDiagramFooterGapPx ?? 6)}
                  onChange={(e) =>
                    printControls.setSummaryDiagramFooterGapPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                和弦卡片间距 {Math.round(printControls.summaryCardGapPx ?? 6)}px
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={Math.round(printControls.summaryCardGapPx ?? 6)}
                  onChange={(e) =>
                    printControls.setSummaryCardGapPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                卡片最小宽 {Math.round(printControls.summaryCardMinWidthPx ?? 104)}px
                <input
                  type="range"
                  min={72}
                  max={180}
                  step={1}
                  value={Math.round(printControls.summaryCardMinWidthPx ?? 104)}
                  onChange={(e) =>
                    printControls.setSummaryCardMinWidthPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                箭头尺寸 {Math.round(printControls.summaryNavArrowSizePx ?? 15)}px
                <input
                  type="range"
                  min={10}
                  max={40}
                  step={1}
                  value={Math.round(printControls.summaryNavArrowSizePx ?? 15)}
                  onChange={(e) =>
                    printControls.setSummaryNavArrowSizePx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                箭头圆角 {Math.round(printControls.summaryNavArrowRadiusPx ?? 2)}px
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={1}
                  value={Math.round(printControls.summaryNavArrowRadiusPx ?? 2)}
                  onChange={(e) =>
                    printControls.setSummaryNavArrowRadiusPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                箭头边框 {Number(printControls.summaryNavArrowBorderWidthPx ?? 1).toFixed(1)}px
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.1}
                  value={printControls.summaryNavArrowBorderWidthPx ?? 1}
                  onChange={(e) =>
                    printControls.setSummaryNavArrowBorderWidthPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                箭头透明度 {Number(printControls.summaryNavArrowOpacity ?? 0.85).toFixed(2)}
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={printControls.summaryNavArrowOpacity ?? 0.85}
                  onChange={(e) =>
                    printControls.setSummaryNavArrowOpacity?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                箭头符号
                <select
                  value={printControls.summaryNavArrowGlyph ?? "angle"}
                  onChange={(e) =>
                    printControls.setSummaryNavArrowGlyph?.(
                      e.target.value === "triangle" ? "triangle" : "angle",
                    )
                  }
                  className="cs-control mt-1 w-full text-xs"
                >
                  <option value="angle">‹ ›</option>
                  <option value="triangle">◀ ▶</option>
                </select>
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                把位字号 {Math.round(printControls.summaryFretLabelFontSize ?? 18)}
                <input
                  type="range"
                  min={8}
                  max={120}
                  step={1}
                  value={Math.round(printControls.summaryFretLabelFontSize ?? 18)}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    // #region agent log
                    fetch(
                      "http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c",
                      {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          "X-Debug-Session-Id": "6e8d0b",
                        },
                        body: JSON.stringify({
                          sessionId: "6e8d0b",
                          runId: "pre-fix",
                          hypothesisId: "H1",
                          location:
                            "components/chord-studio/StylePanel.tsx:printControls:summaryFretLabelFontSize:onChange",
                          message: "ui change summary fret label font size",
                          data: { next },
                          timestamp: Date.now(),
                        }),
                      },
                    ).catch(() => {});
                    // #endregion
                    printControls.setSummaryFretLabelFontSize?.(next);
                  }}
                  className="cs-range mt-1"
                />
              </label>
              <label className="block text-xs text-stone-600">
                标题字号 {Math.round(printControls.summaryTitleFontSize ?? 18)}
                <input
                  type="range"
                  min={14}
                  max={34}
                  step={1}
                  value={Math.round(printControls.summaryTitleFontSize ?? 18)}
                  onChange={(e) =>
                    printControls.setSummaryTitleFontSize?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                把位横向偏移 {Math.round(printControls.summaryFretLabelOffsetXPx ?? 0)}px
                <input
                  type="range"
                  min={-24}
                  max={24}
                  step={1}
                  value={Math.round(printControls.summaryFretLabelOffsetXPx ?? 0)}
                  onChange={(e) =>
                    printControls.setSummaryFretLabelOffsetXPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <label className="mb-2 block text-xs text-stone-600">
                把位预留宽度 {Math.round(printControls.summaryFretLabelLaneWidthPx ?? 18)}px
                <input
                  type="range"
                  min={10}
                  max={60}
                  step={1}
                  value={Math.round(printControls.summaryFretLabelLaneWidthPx ?? 18)}
                  onChange={(e) =>
                    printControls.setSummaryFretLabelLaneWidthPx?.(Number(e.target.value))
                  }
                  className="cs-range mt-1"
                />
              </label>
              <div className="mt-3 rounded-lg border border-[var(--hair)]/70 bg-white/60 p-2">
                <label className="flex items-center gap-2 text-xs text-stone-700">
                  <input
                    type="checkbox"
                    checked={printControls.firstBarreEmphasisEnabled ?? false}
                    onChange={(e) =>
                      printControls.setFirstBarreEmphasisEnabled?.(e.target.checked)
                    }
                  />
                  首横按加粗
                </label>
                <label className="mt-2 block text-xs text-stone-600">
                  线宽倍率 {(printControls.firstBarreStrokeWidthScale ?? 1.6).toFixed(2)}
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={printControls.firstBarreStrokeWidthScale ?? 1.6}
                    onChange={(e) =>
                      printControls.setFirstBarreStrokeWidthScale?.(Number(e.target.value))
                    }
                    className="cs-range mt-1"
                  />
                </label>
                <label className="mt-2 block text-xs text-stone-600">
                  填充透明 {(printControls.firstBarreFillOpacity ?? 0.9).toFixed(2)}
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.01}
                    value={printControls.firstBarreFillOpacity ?? 0.9}
                    onChange={(e) =>
                      printControls.setFirstBarreFillOpacity?.(Number(e.target.value))
                    }
                    className="cs-range mt-1"
                  />
                </label>
              </div>
            </div>
          </section>
        ) : (
          <>
            {canShowPreviewToggles ? (
              <section className="cs-section">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  视图开关
                </p>
                <div className="cs-segment">
                  <button
                    type="button"
                    data-active={printControls.showMeta}
                    onClick={() => printControls.setShowMeta(!printControls.showMeta)}
                  >
                    标题
                  </button>
                  {printControls.showTwoColumnToggle !== false ? (
                    <button
                      type="button"
                      data-active={printControls.twoColumnMode}
                      onClick={() => printControls.setTwoColumnMode(!printControls.twoColumnMode)}
                    >
                      双栏
                    </button>
                  ) : null}
                </div>
              </section>
            ) : null}

            {printControls ? (
              <section className="cs-section rounded-xl border border-[var(--hair)]/80 bg-white/70 p-3 dark:bg-stone-900/40">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  版式微调
                </p>
                <div className="mb-1 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={printControls.fontStep <= printControls.fontStepMin}
                    onClick={printControls.decFont}
                    className="cs-btn cs-btn-secondary h-auto flex-1 rounded-lg px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    −1
                  </button>
                  <span className="min-w-[3rem] text-center text-xs tabular-nums text-stone-600 dark:text-stone-300">
                    {printControls.fontStep >= 0 ? "+" : ""}
                    {printControls.fontStep}
                  </span>
                  <button
                    type="button"
                    disabled={printControls.fontStep >= printControls.fontStepMax}
                    onClick={printControls.incFont}
                    className="cs-btn cs-btn-secondary h-auto flex-1 rounded-lg px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    +1
                  </button>
                </div>
              </section>
            ) : null}
          </>
        )}

        {showColumnControls ? (
          <section className="cs-section">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              分栏
            </p>
            <div className="flex gap-2">
              {([1, 2, 3] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => update({ columns: n })}
                  className={`cs-btn h-auto flex-1 rounded-xl px-2 py-1.5 text-xs font-medium ${
                    st.columns === n
                      ? "cs-btn-primary"
                      : "cs-btn-secondary"
                  }`}
                >
                  {n} 栏
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section className="cs-section rounded-xl border border-[var(--hair)]/80 bg-white/70 p-3 dark:bg-stone-900/40">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            段落标签
          </p>
          <label className="flex items-center gap-2 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={st.sectionBold}
              onChange={(e) => update({ sectionBold: e.target.checked })}
            />
            加粗
          </label>
        </section>

        <section className="cs-section rounded-xl border border-[var(--hair)]/80 bg-white/70 p-3 dark:bg-stone-900/40">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            歌词样式
          </p>
          <label className="mb-2 block text-xs text-stone-600">
            行距 {st.lyricLineHeight.toFixed(2)}
            <input
              type="range"
              min={120}
              max={220}
              value={Math.round(st.lyricLineHeight * 100)}
              onChange={(e) =>
                update({ lyricLineHeight: Number(e.target.value) / 100 })
              }
              className="cs-range mt-1"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={st.lyricBold}
              onChange={(e) => update({ lyricBold: e.target.checked })}
              disabled={widthAffectingControlsLocked}
            />
            加粗
          </label>
        </section>

        <section className="cs-section rounded-xl border border-[var(--hair)]/80 bg-white/70 p-3 dark:bg-stone-900/40">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            和弦样式
          </p>
          <label className="mb-2 block text-xs text-stone-600">
            颜色
            <input
              type="color"
              value={effectiveChordColor}
              onChange={(e) => setDraftChordColor(e.target.value)}
              onBlur={() => update({ chordColor: draftChordColor })}
              onPointerUp={() => update({ chordColor: draftChordColor })}
              className="cs-control mt-1 h-9 w-full cursor-pointer p-1"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={st.chordBold}
              onChange={(e) => update({ chordBold: e.target.checked })}
            />
            加粗
          </label>
          <label className="mt-2 flex items-center gap-2 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={st.chordShadow}
              onChange={(e) => update({ chordShadow: e.target.checked })}
            />
            阴影
          </label>
        </section>

        {transposeControls ? (
          <section className="cs-section rounded-xl border border-[var(--hair)]/80 bg-white/70 p-3 dark:bg-stone-900/40">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              移调
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={transposeControls.dec}
                className="cs-btn cs-btn-secondary h-auto flex-1 rounded-lg px-2 py-1.5 text-xs font-medium"
              >
                −
              </button>
              <span className="min-w-[3rem] text-center text-xs tabular-nums text-stone-600 dark:text-stone-300">
                {transposeControls.offset > 0 ? "+" : ""}
                {transposeControls.offset}
              </span>
              <button
                type="button"
                onClick={transposeControls.inc}
                className="cs-btn cs-btn-secondary h-auto flex-1 rounded-lg px-2 py-1.5 text-xs font-medium"
              >
                +
              </button>
            </div>
            <button
              type="button"
              disabled={transposeControls.offset === 0}
              onClick={transposeControls.reset}
              className="cs-btn cs-btn-secondary mt-2 h-auto w-full rounded-lg px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
            >
              复原
            </button>
          </section>
        ) : null}

      </div>
    </Root>
  );
}
