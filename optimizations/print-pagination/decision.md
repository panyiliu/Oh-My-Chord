# 阶段 2 选型决策（decision）

更新时间：2026-04-22

## 结论

选择 **路线 A（长期目标）**：以 CSS/浏览器打印分页为最终真相。  
同时保留“阶段化收敛”策略：在对账稳定前，不直接移除现有兜底。

---

## 为什么选 A（基于当前证据）

1. 现有故障主要发生在“浏览器物理分页边界”与“预览布局”之间的临界差异（见 `fix-log` #2026-04-20-01/02/03）。
2. 当前系统中，去掉兜底后会立即复发页数断层（见本阶段 PoC 结果），说明“纯 JS 页框并不能单独稳定收敛”。
3. 浏览器最终才是 `window.print` 与 `page.pdf` 的实际分页执行者，长期应将真相向其收敛，而非持续叠加算法补丁。

---

## 为什么不选 B（JS 作为最终真相）

不选 B 不是因为“不可行”，而是当前成本/风险不匹配：

- 需要更强的跨环境测量控制（字体栅格化、DPI、缩放、驱动差异）
- 已有历史复发点正集中在这些边界条件
- 即使 `domPageContainers` 稳定，仍可能与 PDF/打印器页数断层

---

## 当前策略（可执行）

- 路线 A 作为目标，不一步到位；
- 保留并可控化现有三类兜底（已完成阶段 1）：
  - `beforeprint zoom`
  - 单页 `height:auto` 特判
  - 导出 `pageRanges`
- 继续用基准集对账，直到“关闭兜底仍稳定”再逐项下线。

---

## 主副路径声明（2026-04-22 固化）

- **主路径（验收真相）**：`/api/export-pdf`
  - 以 `page.pdf()` 实际产物作为分页与版式裁决标准
  - 所有门禁与回归结论以该路径为准
- **副路径（debug/fallback）**：`window.print()`
  - 允许保留 `beforeprint zoom` 等兼容兜底
  - 不再作为功能验收依据

---

## 兜底治理执行口径（保留/下线/回滚）

- `beforeprint zoom`
  - 保留条件：`zoom_off` 场景存在 `pdf > model/dom` 断层
  - 下线条件：`zoom_off` 连续多轮回归无断层
  - 回滚：恢复 `ff_print_zoom=1`
- 单页 `height:auto`
  - 保留条件：`single_auto_height_off` 场景单页样本出现 `pdf=2` 等临界
  - 下线条件：单页基准在关闭后持续 `pdf=1` 且尾页门禁无异常
  - 回滚：恢复 `ff_single_page_auto_height=1`
- 导出 `pageRanges`
  - 保留条件：当 `pageRanges=false` 下回归出现 `pdf > dom` 失配时作为硬兜底开关
  - 下线条件：`pageRanges=false` 长期稳定且可解释
  - 回滚：`PRINT_EXPORT_USE_PAGE_RANGES=true` 或请求开启

---

## 决策状态

- 状态：`[已确认]`
- 生效范围：`optimizations/print-pagination` 主题内后续阶段任务

