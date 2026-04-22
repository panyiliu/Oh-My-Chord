# 真相与证据（Evidence）

本文件只记录**可在当前代码库中复查的事实**。每条事实都给出代码锚点（文件/关键符号/关键字段）。禁止推测与臆测。

更新时间：2026-04-22

---

## E1. 系统存在两套“决定分页”的机制（双真相）

### E1.1 JS 侧：先生成分页结构（`.page-container`）

- `components/chord-studio/ug-print/UgScore.tsx`
  - 事实：`UgScore` 在 `useEffect` 内调用 `runLayout()` 生成 `PageLayout[] pages`
  - 事实：组件渲染 `pages.map(...)`，每页渲染一个 `UgPageContainer`
- `components/chord-studio/ug-print/UgPageContainer.tsx`
  - 事实：当 `paged` 为真时，会返回一个根节点 `div.page-container`

关键锚点：

- `UgScore.tsx`：`runLayout({ enablePagination: paged, firstPageReservedHeight })`；`data-page-count={pages.length}`
- `UgPageContainer.tsx`：`return <div className="page-container chord-print-page-frame"> ... </div>`

### E1.2 CSS/浏览器侧：打印时仍依赖 `@media print` 的物理分页规则

- `app/globals.css`
  - 事实：`@media print` 下 `.page-container` 采用固定 `height: var(--ug-page-height, 297mm)`（多页默认）
  - 事实：非末页强制 `break-after: page` + `page-break-after: always`
  - 事实：单页特判：`data-page-count="1"` 时改为 `height: auto`（避免临界越界）

关键锚点：

- `globals.css`：`@media print { .page-container { height: var(--ug-page-height, 297mm) !important; ... } }`
- `globals.css`：`.page-container:not(:last-of-type) { break-after: page !important; page-break-after: always !important; }`
- `globals.css`：`.ug-score-root[data-page-count="1"] .page-container { height: auto !important; }`

---

## E2. 首屏预留高度是“估算模型”，并参与 JS 分页预算

- `components/chord-studio/ug-print/UgScore.tsx`
  - 事实：首屏预留高度由 `metaReserve + summaryReserve` 组成
  - 事实：`summaryReserve` 来自 `estimatePrintSummaryReservePx(...)`（估算函数）
  - 事实：该预留以 `firstPageReservedHeight` 传入 `runLayout()`，影响 JS 分页

- `lib/printSummaryReserveEstimate.ts`
  - 事实：这是一个基于参数（cols/gap/svgHeight/navSize 等）的高度估算模型，并非读取实际 DOM 渲染高度
  - 事实：函数内部 safety cushion 已提升到 `+48`（用于覆盖 print-media + SVG 场景下的取整抖动）

关键锚点：

- `UgScore.tsx`：`estimatePrintSummaryReservePx({ chordCount, contentWidthPx, layout: { cols, svgHeightPx, cardGapPx, ... } })`
- `printSummaryReserveEstimate.ts`：`Estimate first-page summary reserve height ... avoids over-reserving`

---

## E3. window.print 路径存在 `beforeprint` 内联 zoom 兜底

- `components/chord-studio/SongPrintShell.tsx`
  - 事实：注册 `beforeprint/afterprint` 事件
  - 事实：`beforeprint` 会遍历 `.chord-studio-print-route .ug-score-root` 并写入 inline `zoom`
  - 事实：`zoom` 由 `resolvePrintPreviewZoom(root)` 计算得出，且存在最小值 `PRINT_SCORE_ZOOM_MIN=0.95` 与 `PRINT_ZOOM_EPSILON=0.005`

关键锚点：

- `SongPrintShell.tsx`：`window.addEventListener("beforeprint", onBeforePrint)`
- `SongPrintShell.tsx`：`root.style.setProperty("zoom", nextZoom)`
- `SongPrintShell.tsx`：`resolvePrintPreviewZoom()` 内使用 `targetTotal/totalHeight` 计算 ratio

---

## E4. PDF 导出路径使用 DOM 页数（`.page-container`）作为 `pageRanges` 兜底上限

- `app/api/export-pdf/route.ts`
  - 事实：导出时访问 `/print/*` 页面并在 `emulateMedia("print")` 后读取 `.page-container` 数量
  - 事实：将该数量写入 `page.pdf({ pageRanges: "1-N" })` 以裁剪页数

关键锚点：

- `export-pdf/route.ts`：`const pages = document.querySelectorAll(".page-container").length`
- `export-pdf/route.ts`：`...(layoutPagesCount > 0 ? { pageRanges: \`1-\${layoutPagesCount}\` } : {}),`

---

## E5. 项目内已有“DOM vs PDF”诊断脚本，并会主动触发 beforeprint

- `scripts/debug-print-automation.mjs`
  - 事实：脚本会 `emulateMedia("print")`，并 `dispatchEvent(new Event("beforeprint"))` 让内联 zoom 生效
  - 事实：脚本同时生成 `preferCSSPageSize` 与 `format: "A4"` 两份 PDF，并读取页数做对比
  - 事实：脚本会输出 `domPageContainers`、`pdfNumPagesPrefer`、`pdfNumPagesA4`

关键锚点：

- `debug-print-automation.mjs`：`window.dispatchEvent(new Event("beforeprint"))`
- `debug-print-automation.mjs`：`domPageContainers: domProbe.pageContainerCount`
- `debug-print-automation.mjs`：`pdfNumPagesPrefer/pdfNumPagesA4`

