"use client";

import { useMemo, useState } from "react";
import type { ChordSettings } from "svguitar";
import type { DiagramLabState } from "@/lib/diagramLab/diagramLabTypes";

type ChordField = {
  key: keyof ChordSettings;
  label: string;
  type: "number" | "color" | "text" | "checkbox" | "select";
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  /** Native tooltip for non-obvious coupling (e.g. svguitar fixed canvas + fret label shrink). */
  title?: string;
};

const sections: Array<{ title: string; fields: ChordField[] }> = [
  {
    title: "常用",
    fields: [
      { key: "style", label: "风格", type: "select", options: ["normal", "handdrawn"] },
      { key: "orientation", label: "方向", type: "select", options: ["vertical", "horizontal"] },
      { key: "color", label: "主色", type: "color" },
      { key: "fingerSize", label: "按键大小", type: "number", min: 0.2, max: 1.6, step: 0.05 },
      { key: "showBarreText", label: "显示横按数字", type: "checkbox" },
    ],
  },
  {
    title: "结构与布局",
    fields: [
      { key: "strings", label: "弦数", type: "number", min: 2, max: 12, step: 1 },
      { key: "frets", label: "显示品数", type: "number", min: 1, max: 12, step: 1 },
      { key: "position", label: "把位起点", type: "number", min: 1, max: 24, step: 1 },
      { key: "fretSize", label: "品格高度", type: "number", min: 0.4, max: 3, step: 0.05 },
      {
        key: "sidePadding",
        label: "左右留白",
        type: "number",
        min: 0,
        max: 1,
        step: 0.01,
        title: "增大留白可为右侧「Nfr」腾出画布空间；过小则 svguitar 会把把位文字递归缩小到难辨。",
      },
      { key: "fixedDiagramPosition", label: "固定图起始高度", type: "checkbox" },
    ],
  },
  {
    title: "视觉风格",
    fields: [
      { key: "color", label: "主色", type: "color" },
      { key: "backgroundColor", label: "背景色", type: "color" },
      { key: "strokeWidth", label: "全局线宽", type: "number", min: 0, max: 6, step: 0.05 },
      { key: "shape", label: "按键形状", type: "select", options: ["circle", "square", "triangle"] },
    ],
  },
  {
    title: "按键与数字",
    fields: [
      { key: "fingerSize", label: "按键大小", type: "number", min: 0.2, max: 1.6, step: 0.05 },
      { key: "fingerColor", label: "按键颜色", type: "color" },
      { key: "showFingerText", label: "显示按键数字", type: "checkbox" },
      { key: "fingerTextSize", label: "按键文字大小", type: "number", min: 0, max: 50, step: 1 },
      { key: "fingerTextColor", label: "按键文字颜色", type: "color" },
      { key: "fingerStrokeWidth", label: "按键描边宽度", type: "number", min: 0, max: 6, step: 0.05 },
      { key: "fingerStrokeColor", label: "按键描边颜色", type: "color" },
    ],
  },
  {
    title: "横按",
    fields: [
      { key: "barreChordStyle", label: "横按样式", type: "select", options: ["straight", "curve", "rectangle"] },
      { key: "barreChordStrokeWidth", label: "横按线宽", type: "number", min: 0, max: 8, step: 0.05 },
      { key: "barreChordStrokeColor", label: "横按线色", type: "color" },
      { key: "barreChordFillEnabled", label: "横按填充", type: "checkbox" },
      { key: "barreChordFillColor", label: "横按填充色", type: "color" },
      { key: "barreChordRadius", label: "横按圆角", type: "number", min: 0, max: 1, step: 0.01 },
      { key: "linkBarreThicknessToFingerSize", label: "横按厚度跟随按键大小", type: "checkbox" },
      { key: "barreSize", label: "横按厚度", type: "number", min: 0.1, max: 1.5, step: 0.05 },
      { key: "showBarreText", label: "显示横按数字", type: "checkbox" },
      { key: "suppressFingersCoveredByBarre", label: "横按覆盖处隐藏按键", type: "checkbox" },
    ],
  },
  {
    title: "把位与标记",
    fields: [
      { key: "noPosition", label: "隐藏把位标签", type: "checkbox" },
      { key: "fretLabelPosition", label: "把位标签位置", type: "select", options: ["left", "right"] },
      {
        key: "fretLabelFontSize",
        label: "把位字号",
        type: "number",
        min: 8,
        max: 120,
        step: 1,
        title: "仅在高把位显示 Nfr 时生效；该字号与主图尺寸解耦，不会联动缩放和弦主图。",
      },
      { key: "showFretMarkers", label: "显示品位标记点", type: "checkbox" },
      { key: "fretMarkerShape", label: "品位点形状", type: "select", options: ["circle", "square", "triangle"] },
      { key: "fretMarkerSize", label: "品位点大小", type: "number", min: 0.1, max: 1, step: 0.01 },
      { key: "fretMarkerColor", label: "品位点颜色", type: "color" },
      { key: "doubleFretMarkerDistance", label: "双品位点间距", type: "number", min: 0.1, max: 1.2, step: 0.01 },
      { key: "emptyStringIndicatorSize", label: "X/O 标记尺寸", type: "number", min: 0.2, max: 1.2, step: 0.01 },
    ],
  },
  {
    title: "标题与文本",
    fields: [
      { key: "title", label: "标题覆盖", type: "text" },
      { key: "titleFontSize", label: "标题字号", type: "number", min: 8, max: 80, step: 1 },
      { key: "titleBottomMargin", label: "标题边距", type: "number", min: 0, max: 32, step: 1 },
      { key: "fontFamily", label: "字体族", type: "text" },
      { key: "tuningsFontSize", label: "调弦文字大小", type: "number", min: 8, max: 48, step: 1 },
      { key: "watermark", label: "水印文字", type: "text" },
      { key: "watermarkColor", label: "水印颜色", type: "color" },
      { key: "watermarkFontSize", label: "水印字号", type: "number", min: 8, max: 40, step: 1 },
    ],
  },
];

function normalizeColor(v: unknown): string {
  const s = String(v ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : "#111111";
}

export function DiagramParamPanel({
  state,
  onPatchChordSettings,
  onPatchUi,
  onReset,
  onCopyJson,
  printHref,
  onCopyPrintLink,
}: {
  state: DiagramLabState;
  onPatchChordSettings: (patch: Partial<ChordSettings>) => void;
  onPatchUi: (patch: Partial<DiagramLabState["ui"]>) => void;
  onReset: () => void;
  onCopyJson: () => void;
  printHref: string;
  onCopyPrintLink: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visibleSections = useMemo(() => {
    if (!q) return sections;
    return sections
      .map((s) => ({
        ...s,
        fields: s.fields.filter((f) => {
          const hay = `${s.title} ${String(f.key)} ${f.label}`.toLowerCase();
          return hay.includes(q);
        }),
      }))
      .filter((s) => s.fields.length > 0);
  }, [q]);

  return (
    <aside className="diagram-lab-panel">
      <header className="diagram-lab-panel-header">
        <h2>参数实验室</h2>
        <div className="diagram-lab-panel-actions">
          <button type="button" onClick={onCopyJson}>
            复制参数JSON
          </button>
          <button type="button" onClick={onReset}>
            恢复默认
          </button>
        </div>
      </header>

      <section className="diagram-lab-section">
        <h3>打印同步</h3>
        <div className="diagram-lab-grid">
          <label>
            标题
            <input
              type="text"
              value={state.ui.metaTitle}
              onChange={(e) => onPatchUi({ metaTitle: e.target.value })}
            />
          </label>
          <label>
            艺术家
            <input
              type="text"
              value={state.ui.metaArtist}
              onChange={(e) => onPatchUi({ metaArtist: e.target.value })}
            />
          </label>
          <label className="diagram-lab-checkbox">
            <input
              type="checkbox"
              checked={state.ui.useRawTextOverride}
              onChange={(e) => onPatchUi({ useRawTextOverride: e.target.checked })}
            />
            自定义谱面文本（和弦/歌词）
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            谱面文本
            <textarea
              value={state.ui.rawTextOverride}
              onChange={(e) =>
                onPatchUi({
                  rawTextOverride: e.target.value,
                  useRawTextOverride: true,
                })
              }
              placeholder="直接编辑：支持 [Verse] 等段落标题、和弦行、歌词行。留空则使用自动生成。"
              rows={10}
              style={{
                width: "100%",
                resize: "vertical",
                fontFamily: "var(--font-mono)",
                lineHeight: 1.4,
              }}
            />
          </label>
          <label className="diagram-lab-checkbox">
            <input
              type="checkbox"
              checked={state.ui.showMeta}
              onChange={(e) => onPatchUi({ showMeta: e.target.checked })}
            />
            显示元信息
          </label>
          <label>
            纸张
            <select
              value={state.ui.printPaper}
              onChange={(e) =>
                onPatchUi({
                  printPaper: e.target.value as DiagramLabState["ui"]["printPaper"],
                })
              }
            >
              <option value="a4">A4</option>
              <option value="letter">Letter</option>
              <option value="legal">Legal</option>
            </select>
          </label>
          <label className="diagram-lab-checkbox">
            <input
              type="checkbox"
              checked={state.ui.printTwoColumnMode}
              onChange={(e) => onPatchUi({ printTwoColumnMode: e.target.checked })}
            />
            双栏打印
          </label>
          <label>
            双栏间距(em)
            <input
              type="number"
              min={0.8}
              max={6}
              step={0.1}
              value={state.ui.printTwoColumnGapEm}
              onChange={(e) => onPatchUi({ printTwoColumnGapEm: Number(e.target.value) })}
            />
          </label>
          <label>
            和弦名与图间距(px)
            <input
              type="number"
              min={0}
              max={48}
              step={1}
              value={state.ui.summaryTitleDiagramGapPx}
              onChange={(e) =>
                onPatchUi({ summaryTitleDiagramGapPx: Number(e.target.value) })
              }
            />
          </label>
          <label>
            变体按钮与图间距(px)
            <input
              type="number"
              min={-12}
              max={64}
              step={1}
              value={state.ui.summaryDiagramFooterGapPx}
              onChange={(e) =>
                onPatchUi({ summaryDiagramFooterGapPx: Number(e.target.value) })
              }
            />
          </label>
          <label>
            和弦卡片间距(px)
            <input
              type="number"
              min={0}
              max={40}
              step={1}
              value={state.ui.summaryCardGapPx}
              onChange={(e) =>
                onPatchUi({ summaryCardGapPx: Number(e.target.value) })
              }
            />
          </label>
          <label>
            把位横向偏移(px)
            <input
              type="number"
              min={-48}
              max={48}
              step={1}
              value={state.ui.summaryFretLabelOffsetXPx}
              onChange={(e) =>
                onPatchUi({ summaryFretLabelOffsetXPx: Number(e.target.value) })
              }
            />
          </label>
          <label>
            把位预留宽度(px)
            <input
              type="number"
              min={10}
              max={80}
              step={1}
              value={state.ui.summaryFretLabelLaneWidthPx}
              onChange={(e) =>
                onPatchUi({ summaryFretLabelLaneWidthPx: Number(e.target.value) })
              }
            />
          </label>
        </div>
        <div className="diagram-lab-link-row">
          <input type="text" readOnly value={printHref} />
          <a href={printHref} target="_blank" rel="noreferrer" className="diagram-lab-link-btn">
            打开打印预览
          </a>
          <button type="button" onClick={onCopyPrintLink}>
            复制打印链接
          </button>
        </div>
      </section>

      <section className="diagram-lab-section">
        <h3>卡片与箭头样式（额外）</h3>
        <div className="diagram-lab-grid">
          <label>
            图宽(px)
            <input
              type="number"
              min={120}
              max={480}
              step={1}
              value={state.ui.diagramWidthPx}
              onChange={(e) => onPatchUi({ diagramWidthPx: Number(e.target.value) })}
            />
          </label>
          <label>
            图高(px)
            <input
              type="number"
              min={100}
              max={420}
              step={1}
              value={state.ui.diagramHeightPx}
              onChange={(e) => onPatchUi({ diagramHeightPx: Number(e.target.value) })}
            />
          </label>
          <label>
            汇总列数
            <input
              type="number"
              min={2}
              max={12}
              step={1}
              value={state.ui.summaryCols}
              onChange={(e) => onPatchUi({ summaryCols: Number(e.target.value) })}
            />
          </label>
          <label>
            汇总图高(px)
            <input
              type="number"
              min={64}
              max={220}
              step={1}
              value={state.ui.summaryDiagramHeightPx}
              onChange={(e) =>
                onPatchUi({ summaryDiagramHeightPx: Number(e.target.value) })
              }
            />
          </label>
          <label>
            阴影透明度
            <input
              type="number"
              min={0}
              max={1}
              step={0.01}
              value={state.ui.cardShadowOpacity}
              onChange={(e) => onPatchUi({ cardShadowOpacity: Number(e.target.value) })}
            />
          </label>
          <label>
            阴影模糊(px)
            <input
              type="number"
              min={0}
              max={80}
              step={1}
              value={state.ui.cardShadowBlur}
              onChange={(e) => onPatchUi({ cardShadowBlur: Number(e.target.value) })}
            />
          </label>
          <label>
            阴影Y偏移(px)
            <input
              type="number"
              min={0}
              max={40}
              step={1}
              value={state.ui.cardShadowOffsetY}
              onChange={(e) => onPatchUi({ cardShadowOffsetY: Number(e.target.value) })}
            />
          </label>
          <label>
            箭头尺寸(px)
            <input
              type="number"
              min={10}
              max={40}
              step={1}
              value={state.ui.navArrowSize}
              onChange={(e) => onPatchUi({ navArrowSize: Number(e.target.value) })}
            />
          </label>
          <label>
            箭头圆角(px)
            <input
              type="number"
              min={0}
              max={24}
              step={1}
              value={state.ui.navArrowRadius}
              onChange={(e) => onPatchUi({ navArrowRadius: Number(e.target.value) })}
            />
          </label>
          <label>
            箭头边框宽(px)
            <input
              type="number"
              min={0}
              max={6}
              step={0.1}
              value={state.ui.navArrowBorderWidth}
              onChange={(e) => onPatchUi({ navArrowBorderWidth: Number(e.target.value) })}
            />
          </label>
          <label>
            箭头透明度
            <input
              type="number"
              min={0}
              max={1}
              step={0.01}
              value={state.ui.navArrowOpacity}
              onChange={(e) => onPatchUi({ navArrowOpacity: Number(e.target.value) })}
            />
          </label>
          <label>
            速览显示数量
            <input
              type="number"
              min={1}
              max={60}
              step={1}
              value={state.ui.visibleCount}
              onChange={(e) => onPatchUi({ visibleCount: Number(e.target.value) })}
            />
          </label>
          <label>
            卡片宽度
            <input
              type="number"
              min={90}
              max={260}
              step={2}
              value={state.ui.cardMinWidth}
              onChange={(e) => onPatchUi({ cardMinWidth: Number(e.target.value) })}
            />
          </label>
          <label>
            图高度
            <input
              type="number"
              min={70}
              max={220}
              step={1}
              value={state.ui.chartHeight}
              onChange={(e) => onPatchUi({ chartHeight: Number(e.target.value) })}
            />
          </label>
          <label>
            速览把位字号
            <input
              type="number"
              min={10}
              max={120}
              step={1}
              value={state.ui.summaryFretLabelFontSize}
              onChange={(e) => {
                const n = Number(e.target.value);
                onPatchChordSettings({ fretLabelFontSize: n });
              }}
            />
          </label>
          <label>
            悬停卡片宽度
            <input
              type="number"
              min={120}
              max={320}
              step={1}
              value={state.ui.hoverCardWidth}
              onChange={(e) => onPatchUi({ hoverCardWidth: Number(e.target.value) })}
            />
          </label>
          <label>
            悬停图高度
            <input
              type="number"
              min={80}
              max={260}
              step={1}
              value={state.ui.hoverChartHeight}
              onChange={(e) => onPatchUi({ hoverChartHeight: Number(e.target.value) })}
            />
          </label>
          <label>
            悬停把位字号
            <input
              type="number"
              min={10}
              max={72}
              step={1}
              value={state.ui.hoverFretLabelFontSize}
              onChange={(e) => onPatchUi({ hoverFretLabelFontSize: Number(e.target.value) })}
            />
          </label>
          <label className="diagram-lab-checkbox">
            <input
              type="checkbox"
              checked={state.ui.showSummaryPosition}
              onChange={(e) => onPatchUi({ showSummaryPosition: e.target.checked })}
            />
            速览显示把位
          </label>
          <label className="diagram-lab-checkbox">
            <input
              type="checkbox"
              checked={state.ui.showHoverPosition}
              onChange={(e) => onPatchUi({ showHoverPosition: e.target.checked })}
            />
            悬停显示把位
          </label>
          <label>
            箭头字符
            <select
              value={state.ui.navArrowGlyph}
              onChange={(e) =>
                onPatchUi({
                  navArrowGlyph: e.target.value as DiagramLabState["ui"]["navArrowGlyph"],
                })
              }
            >
              <option value="angle">‹ ›</option>
              <option value="triangle">◀ ▶</option>
            </select>
          </label>
          <label className="diagram-lab-checkbox">
            <input
              type="checkbox"
              checked={state.ui.firstBarreEmphasisEnabled}
              onChange={(e) =>
                onPatchUi({ firstBarreEmphasisEnabled: e.target.checked })
              }
            />
            首个横按加粗
          </label>
          <label>
            首横按线宽倍率
            <input
              type="number"
              min={1}
              max={3}
              step={0.05}
              value={state.ui.firstBarreStrokeWidthScale}
              onChange={(e) =>
                onPatchUi({ firstBarreStrokeWidthScale: Number(e.target.value) })
              }
            />
          </label>
          <label>
            首横按填充透明
            <input
              type="number"
              min={0.1}
              max={1}
              step={0.01}
              value={state.ui.firstBarreFillOpacity}
              onChange={(e) =>
                onPatchUi({ firstBarreFillOpacity: Number(e.target.value) })
              }
            />
          </label>
        </div>
      </section>

      <section className="diagram-lab-section">
        <h3>参数筛选</h3>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="输入参数名，如：横按、把位、颜色..."
        />
      </section>

      {visibleSections.map((section) => (
        <section className="diagram-lab-section" key={section.title}>
          <h3>{section.title}</h3>
          <div className="diagram-lab-grid">
            {section.fields.map((f) => {
              const value = state.chordSettings[f.key];
              const tip = f.title ? { title: f.title } : {};
              if (f.type === "checkbox") {
                return (
                  <label key={String(f.key)} className="diagram-lab-checkbox" {...tip}>
                    <input
                      type="checkbox"
                      checked={Boolean(value)}
                      onChange={(e) =>
                        onPatchChordSettings({ [f.key]: e.target.checked } as Partial<ChordSettings>)
                      }
                    />
                    {f.label}
                  </label>
                );
              }
              if (f.type === "select") {
                return (
                  <label key={String(f.key)} {...tip}>
                    {f.label}
                    <select
                      value={String(value ?? f.options?.[0] ?? "")}
                      onChange={(e) =>
                        onPatchChordSettings({ [f.key]: e.target.value } as Partial<ChordSettings>)
                      }
                    >
                      {(f.options ?? []).map((op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              }
              if (f.type === "color") {
                return (
                  <label key={String(f.key)} {...tip}>
                    {f.label}
                    <input
                      type="color"
                      value={normalizeColor(value)}
                      onChange={(e) =>
                        onPatchChordSettings({ [f.key]: e.target.value } as Partial<ChordSettings>)
                      }
                    />
                  </label>
                );
              }
              if (f.type === "number") {
                return (
                  <label key={String(f.key)} {...tip}>
                    {f.label}
                    <input
                      type="number"
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      value={Number(value ?? 0)}
                      onChange={(e) =>
                        onPatchChordSettings({
                          [f.key]: Number(e.target.value),
                        } as Partial<ChordSettings>)
                      }
                    />
                  </label>
                );
              }
              return (
                <label key={String(f.key)} {...tip}>
                  {f.label}
                  <input
                    type="text"
                    value={String(value ?? "")}
                    onChange={(e) =>
                      onPatchChordSettings({ [f.key]: e.target.value } as Partial<ChordSettings>)
                    }
                  />
                </label>
              );
            })}
          </div>
        </section>
      ))}
    </aside>
  );
}
