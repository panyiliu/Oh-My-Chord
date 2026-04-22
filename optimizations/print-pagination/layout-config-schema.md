# Layout Config Schema（草案 v1）

## 目标

定义打印分页与渲染共享的单一布局输入对象 `layoutConfig`，避免 CSS 变量、组件 props、分页估算函数三套参数并行导致的“双真相”。

## 顶层结构

```ts
type LayoutConfig = {
  page: PageConfig;
  typography: TypographyConfig;
  summary: SummaryConfig;
  featureFlags: FeatureFlagsConfig;
};
```

## 字段清单

### `page`

- `paper`: `"a4" | "letter"`
- `dpiBase`: `number`（默认 96）
- `printMarginPx`: `number`（当前主路径建议 0）
- `columnMode`: `1 | 2`
- `singlePageAutoHeightFallback`: `boolean`（保留兜底开关，非模型核心）

### `typography`

- `fontScale`: `number`（映射当前 `font_size`）
- `lineHeight`: `number`
- `chordBold`: `boolean`
- `lyricBold`: `boolean`
- `sectionBold`: `boolean`

### `summary`

- `enabled`: `boolean`
- `cols`: `number`
- `svgWidthPx`: `number`
- `svgHeightPx`: `number`
- `cardGapPx`: `number`
- `cardMinWidthPx`: `number`
- `titleFontSizePx`: `number`
- `titleDiagramGapPx`: `number`
- `diagramFooterGapPx`: `number`
- `fretLabelFontSizePx`: `number`
- `fretLabelLaneWidthPx`: `number`
- `fretLabelOffsetXPx`: `number`
- `navArrow`:
  - `sizePx`
  - `radiusPx`
  - `borderWidthPx`
  - `opacity`
  - `glyph: "angle" | "triangle"`

### `featureFlags`

- `enableBeforePrintZoom`: `boolean`
- `enableExportPageRanges`: `boolean`
- `enableLayoutAssertionsGate`: `boolean`

## 输入映射原则

1. URL / localStorage / 默认值先合并到 `layoutConfig`（唯一入口）
2. 渲染层仅读 `layoutConfig`
3. 分页层仅读 `layoutConfig`
4. 回归脚本输出 `layoutConfigDigest`（用于对账定位）

## 迁移顺序建议

1. 先在 `SongPrintShell` 内生成 `layoutConfig`（不改渲染行为）
2. `UgScore` 分页预留改为只接收 `layoutConfig.summary`
3. 逐步下线散落参数与估算函数重复输入

