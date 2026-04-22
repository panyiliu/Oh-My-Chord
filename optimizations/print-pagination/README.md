# 打印分页：单一真相治理（print-pagination）

## 0. TL;DR

当前系统的打印分页稳定性依赖多套机制叠加：

- **JS 分页（布局引擎）**：`runLayout()` 先把内容切成 `PageLayout[]`，渲染为多个 `.page-container`
- **浏览器/CSS 物理分页**：`@media print` + `break-after/page-break-after` + 固定页高参与真实打印/PDF 分页
- **导出兜底**：`/api/export-pdf` 用 `.page-container` 数量写入 `pageRanges`，强行裁剪 PDF 页数
- **打印弹窗兜底**：`beforeprint` 内联 `zoom`，试图避开 Chromium 取整临界

这意味着：**分页真相不是单一来源**，而是“布局 + CSS + 导出兜底 + 缩放容差”的组合。

本主题的目标是在不瞎编、不冒进的前提下，逐步将系统收敛到可解释、可验收的“单一真相分页”架构。

---

## 1. 真相（Facts）与证据入口

请先读 `evidence.md`，该文件只包含能在仓库中复查的事实与代码锚点：

- `./evidence.md`

---

## 2. 当前问题（Problems）

详见 `problems.md`：

- `./problems.md`

---

## 3. 目标态（Goals）

详见 `goals.md`：

- `./goals.md`

---

## 4. 分阶段计划（Plan）

详见 `plan.md`：

- `./plan.md`

---

## 4.1 策略固化（主副路径 / snapshot / 兜底下线条件）

- `./policy.md`

---

## 5. TODO 列表

详见 `todo.md`：

- `./todo.md`
- `./layout-config-schema.md`（`layoutConfig` 单对象草案）

---

## 6. 验收口径（统一对账）

无论走哪条路线（CSS 真相 / JS 真相），都必须用同一组硬指标做对账：

1. **DOM 页数**：`document.querySelectorAll(".page-container").length`
2. **window.print 弹窗页数**：需要人工/脚本观测（项目内已有 Playwright 诊断脚本作为近似）
3. **PDF 页数**：`page.pdf()` 输出后读取实际页数（项目内已有 `scripts/debug-print-automation.mjs`）
4. **尾页空白率**：以截图像素比例或可见内容高度阈值量化（后续可加入视觉/像素对比脚本）

现阶段的工程原则是：**先把对账变成“可持续自动化”，再谈移除兜底**。

---

## 6.1 一键回归（推荐）

为避免“脚本散落 + 产物分散”，现提供一键回归入口（会依次跑矩阵与三类门禁，并把摘要落盘到 `artifacts/`）：

```bash
# 需要 dev server 在 http://127.0.0.1:3000
npm run print:regress
```

常用环境变量：

- `BASE_URL`：dev server 地址（默认 `http://127.0.0.1:3000`）
- `SONG_IDS`：覆盖基准集（逗号分隔），同时作用于矩阵与尾页门禁
- `OUT_DIR`：artifacts 输出目录（默认 `optimizations/print-pagination/artifacts`）

单独执行（调试用）：

```bash
npm run print:matrix
npm run print:gate:dom-vs-pdf
npm run print:gate:tail-blank
npm run print:gate:layout
```

其中 `print:gate:layout` 会输出结构化断言结果（中轴对齐、水平溢出、容器溢出），用于补齐“页数一致但布局失真”的盲区。

---

## 7. 阶段 1 已落地开关（默认保持现状）

为保证“先可控、再收敛”，当前已将三类兜底机制做成可开关（默认开启）：

- `beforeprint zoom`（打印页 URL 参数）
  - `ff_print_zoom=1`（默认）/ `ff_print_zoom=0`
- 单页 `height:auto` 特判（打印页 URL 参数）
  - `ff_single_page_auto_height=1`（默认）/ `ff_single_page_auto_height=0`
- 导出 `pageRanges` 兜底（请求参数 + 环境变量）
  - 请求：`exportFeatureFlags.pageRanges`（默认 `false`）
  - 环境变量：`PRINT_EXPORT_USE_PAGE_RANGES`（默认 `true`；可全局关闭）

---

## 8. 阶段 2 已完成产物

- 选型决策：`decision.md`
  - 结论：长期选择路线 A（CSS/浏览器分页为真相），短期继续保留并可控化兜底
- 最小 PoC：`poc.md`
  - 结果：关闭关键打印兜底后，基准集出现系统性 DOM/PDF 页数断层（+1 页）

---

## 9. 阶段 3（本轮）执行结果

- `T3.1`：`beforeprint zoom` 已降级为“仅多页触发”
  - 记录：`artifacts/2026-04-22-t3-1-zoom-degrade.md`
- `T3.2`：`pageRanges` 已降级为“请求默认关闭，保留开关回滚”
  - 记录：`artifacts/2026-04-22-t3-2-pageranges-default-off.md`
- `T3.3`：单页 `height:auto` 已完成证据化评估，当前结论为“暂不可下线”
  - 记录：`artifacts/2026-04-22-t3-3-single-page-auto-height-decision.md`
- 新增回归矩阵脚本：`scripts/debug-print-stage3-matrix.mjs`

---

## 10. 打印单一路径（PDF）改造

为彻底规避 `window.print` 与系统打印管线差异，本轮将打印入口统一到 `/api/export-pdf`：

- `/print` 顶栏「打印预览」不再调用 `window.print()`
- 「打印预览」改为调用 `/api/export-pdf` 生成 PDF，并在新标签页打开 PDF
- 「导出 PDF」沿用同一请求链路，仅保留“下载”分支
- 两个按钮共用同一 payload 与状态互斥，避免并发触发

验证与交付记录见：

- `artifacts/2026-04-22-print-single-path-via-pdf.md`

