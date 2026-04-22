# 打印分页治理策略（policy）

更新时间：2026-04-22

## 1) 主副路径（必须固定）

- **主路径（真相）**：`/api/export-pdf`（Playwright 渲染 `/print/*` → 产出 PDF）
  - **唯一裁决**：PDF 的真实页数与版式（`page.pdf()` + 解析页数/截图门禁）
  - **回归入口**：`npm run print:regress`（matrix + 门禁）
- **副路径（非真相/仅 debug 或 fallback）**：`window.print()`
  - 不用于验收与回归门禁
  - 允许存在少量“兜底”以降低临界复发概率，但必须可开关、可对账

## 2) snapshot（可追溯、可回放）

### 2.1 目标

- **短链**：`/print/:songId?...&snapshot_key=<id>`（避免 `snapshot=` 过长）
- **跨设备回放**：任意设备拿到同一 `snapshot_key` 都能恢复相同打印输入
- **导出追溯**：每次导出都能记录一个稳定 id，用于问题回放与 artifacts 关联

### 2.2 当前实现（单一路径）

- **服务端持久化 API**：`POST /api/print-snapshot` → `{ id, expiresAt }`；`GET /api/print-snapshot?id=<id>` → `{ snapshot }`
- **打印页恢复顺序**（`/print/*`）：
  1. `snapshot_key` 命中 localStorage（导出环境会被服务端注入）
  2. `snapshot_key` 未命中 → 回源 `GET /api/print-snapshot?id=...`（跨设备回放）
  3. 回退兼容：旧参数 `snapshot=`（仅用于兼容/应急）
- **生命周期**：默认 TTL 7 天；服务端写入时做 best-effort 过期清理（有上限，避免目录膨胀）

## 3) 历史兜底（必须有下线条件）

本主题的原则是：**不靠感觉下线**，必须以 `print:regress` 门禁证据为准。

### 3.1 `beforeprint zoom`（URL 参数：`ff_print_zoom`）

- **保留原因**：Chromium 打印介质下存在临界取整导致“额外空白页”的历史复发点
- **下线条件**：
  - 基准集在 `ff_print_zoom=0` 下，`DOM vs PDF` 页数对账长期稳定（连续多次回归无 +1）
  - `tail-blank` 门禁无新增可疑尾页
- **回滚**：恢复默认 `ff_print_zoom=1`

### 3.2 单页 `height:auto` 特判（URL 参数：`ff_single_page_auto_height`）

- **保留原因**：单页临界越界/取整会触发 PDF/打印多 1 页
- **下线条件**：
  - 基准单页样本在 `ff_single_page_auto_height=0` 下，PDF 页数仍为 1 且无尾页空白
- **回滚**：恢复默认 `ff_single_page_auto_height=1`

### 3.3 导出 `pageRanges` 兜底（请求参数 + 环境变量）

- **保留原因**：导出侧可作为最后一道“硬裁剪”兜底，避免 Playwright `page.pdf()` 偶发多页
- **下线条件**：
  - `pageRanges=false`（请求默认）下，基准集 PDF 页数长期与 DOM 一致
  - 若出现偏差，必须先定位“真因”（CSS/布局临界/字体载入）再讨论下线
- **回滚**：环境变量 `PRINT_EXPORT_USE_PAGE_RANGES=true` 或请求开启

## 4) 认知噪声清理范围（约束）

- 任何“debug-only”开关/注释必须明确标注作用域（仅 dev/仅 debug/仅回放），避免被误用为主路径逻辑。

