# TODO（可执行任务列表）

更新时间：2026-04-22（v2）

说明：

- 每条任务必须可验收（有证据输出）
- 状态分为 `[x]` 已完成 / `[ ]` 待完成
- 优先级：P0 > P1 > P2

---

## P0：模型化改造（先做最小闭环）

- [x] **T6.1 定义统一布局配置 `layoutConfig`（单对象）**
  - 覆盖：summary/meta/page 尺寸、间距、列数、图高、标题/footer gap、卡片模式等
  - 2026-04-22：已落盘草案 `layout-config-schema.md`
  - 验收：渲染与分页仅从同一对象读取，不再各自推导关键参数

- [x] **T6.2 实现 MVP 分页函数 `paginate(blocks, layoutConfig) -> pages[]`**
  - 范围：先支持 print-summary + meta 主链路
  - 2026-04-22：新增 `lib/layout/modelPaginator.ts` 与单测，落地可复算的模型分页入口（single/double + first-page reserve）
  - 说明：当前为独立模型函数，主链路接入与模型参数统一将继续在后续节点推进
  - 验收：给定同输入，分页结果稳定且可复算（无运行时随机分叉）

- [x] **T6.3 建立“分页模型对账”脚本**
  - 对账项：`modelPages` vs `domPageContainers` vs `pdfNumPages`
  - 2026-04-22：`debug-print-automation.mjs` 输出 `modelPages`（来自 `ug-score-root[data-page-count]`），`print-pagination-gate.mjs` 升级为三方对账（Model/DOM/PDF）并落盘到 `artifacts/`
  - 验收：基准集对账结果可落盘到 `artifacts/`，并能识别偏差来源

---

## P1：snapshot 可重建能力

- [x] **T7.1 设计 snapshot 持久化策略（至少一条主路径）**
  - 备选：短链压缩串 / 服务端 KV-DB / hash 重建
  - 验收：同一 snapshot 可跨设备重放

- [x] **T7.2 导出链路接入“可追溯 snapshot id”**
  - 验收：每次导出 artifacts 可记录 snapshot id，支持问题回放

- [x] **T7.3 定义 snapshot 生命周期与清理策略**
  - 验收：有 TTL/容量策略，不影响导出稳定性与调试可追踪性

---

## P1：结构化视觉门禁

- [x] **T8.1 增加布局断言：中轴对齐**
  - 指标示例：标题中心/主图中心/footer 中心偏差阈值
  - 2026-04-22：已落地 `scripts/print-layout-assertions-gate.mjs`，输出 `alignFailureCount/maxAlignDeltaPx`
  - 验收：超阈值自动标红，不依赖人工目测

- [x] **T8.2 增加布局断言：溢出/断裂检测**
  - 指标示例：元素越界、跨页截断、尾页空白占比
  - 2026-04-22：已覆盖 `horizontalOverflowCount/containerOverflowCount`；尾页空白由 `print-tail-blank-gate` 继续负责
  - 验收：门禁报告可定位到 songId + 页面 + 元素类型

- [x] **T8.3 将结构断言纳入 `print:regress`**
  - 2026-04-22：`print:regress` 新增 `gate:layout-assertions` 步骤，`package.json` 新增 `print:gate:layout`
  - 验收：回归入口一次产出页数门禁 + 结构门禁

- [x] **T8.4 补齐结构断言基准覆盖（至少 2 个含 summary 的 songId）**
  - 背景：当前默认基准集在 `show_meta=0` 下 `measuredCards=0`，结构断言覆盖不足
  - 2026-04-22：基准集切换为 `ac00.../71da.../9c61...`，结构门禁可稳定观测 `measuredCards`（样本：`71da...=7`、`9c61...=3`）
  - 验收：`gate-layout-assertions` 报告中 `coverageGapCount` 显著下降，且可稳定观测 `alignFailureCount/maxAlignDeltaPx`

- [x] **T8.5 修复结构门禁新发现：首页 `page-container` 内容溢出**
  - 背景：`71da3dee-1691-4440-a835-914bcc67ff3e` 在 `gate-layout-assertions` 中出现 `containerOverflowCount=1`（delta≈35px）
  - 2026-04-22：已通过提升 `estimatePrintSummaryReservePx()` 安全余量完成修复，详见 `memory-bank/fix-log.md` `#2026-04-22-08`
  - 验收：该样本 `containerOverflowCount` 归零，且不引入 `dom/pdf` 页数回归

---

## P2：兜底治理与策略固化

- [x] **T9.1 固化主副路径策略文档**
  - 明确：`/api/export-pdf` 为主真相路径；`window.print` 非主路径
  - 2026-04-22：已在 `decision.md` 与 `policy.md` 固化“主路径验收 / 副路径 debug-fallback”边界
  - 验收：`decision.md` / `plan.md` 有明确条款与回滚条件

- [x] **T9.2 逐项评估历史兜底可下线条件**
  - 项目：zoom / 单页 height:auto / pageRanges 兼容开关
  - 2026-04-22：已补齐每项“保留条件 / 下线条件 / 回滚方案”，并与门禁场景（`zoom_off`、`single_auto_height_off`）建立对应关系
  - 验收：每项有“保留条件、下线条件、证据链接”

- [x] **T9.3 清理“认知噪声”注释与遗留开关说明**
  - 2026-04-22：已统一核心文档对主副路径与兜底作用域的描述；并清理 `SongPrintShell` 中容易误导为“主路径打印依赖 window.print”的注释
  - 验收：代码与文档中的路径边界一致，不再混淆主链路

