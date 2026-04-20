# MyChord 项目总复盘（完整版）

本目录用于沉淀“项目全景 + 踩坑全记录”，可作为后续重构与团队对齐基线。

## 文档列表

1. `01_ARCHITECTURE_AND_CAPABILITIES_FULL.md`  
   项目架构、技术栈、功能实现路径、核心模块职责、端到端数据流
2. `02_PITFALLS_PATCH_HISTORY_AND_ROOT_CAUSE.md`  
   全量踩坑与“拆东墙补西墙”历史、问题根因、修复策略、为什么会发生、如何防止复发
3. `03_LAYOUT_RHYTHM_INCIDENT_POSTMORTEM.md`  
   双栏空白问题专项复盘：为何反复、为何曾误判修复、终局方案做了什么、自动化证据与后续防线
4. `04_LAYOUT_CONTRACT_REFACTOR_POSTMORTEM.md`  
   Layout Contract 重构复盘：为什么必须重构、根因是什么、走过哪些弯路、最终如何通过 RowModel+SpacingToken 收敛
5. `05_REFLECTION_AND_PROCESS_CHANGES.md`  
   反省与改进：为何多轮修复仍反复、哪些表述不合格、以及后续用测试门禁/契约分层彻底避免重演
6. `RED_LINES.md`  
   红线限制与禁区 + 回归测试矩阵（PA/R/T/TR/D）+ PR 审查清单
7. **`../../.cursorrules/REAL_REDLINE_GATE.md`**（仓库根目录 `.cursorrules`）  
   **事故驱动合并门禁**：五大域红线（抓取/解析/布局测量/多栏/打印PDF）、流程六问、与 `.cursor/rules` 的优先级说明；**建议在 AI 协作与 Code Review 时与 `RED_LINES` 对照使用**

## 阅读顺序

1. 先读 `01`，统一“系统是怎么工作的”
2. 再读 `02`，理解“为什么之前会不稳定”
3. 最后把 `02` 的防线项映射到 `docs/spec-v2/` 与 `.cursor/rules/`
4. 遇到布局节奏类问题时，优先阅读 `03` 对照排查
5. 需要理解本次“从补丁到契约重构”的决策与路径时，阅读 `04`
6. 需要了解“为什么会反复 + 以后怎么保证不再反复”时，阅读 `05`
7. 需要**单页合并红线**（含抓取状态机、PDF 因果链、多栏三角、PR 六问）时，阅读 `.cursorrules/REAL_REDLINE_GATE.md`

## 结论快照

- 当前项目已经具备：编辑、实时预览、打印预览、PDF 导出、URL 抓取（含 UG 验证状态机）等核心能力。
- 历史不稳定点主要集中在：输入协议不够强约束、Measure 与 Render 不一致、预览与导出分页器差异、以及“先补视觉后补契约”的修复路径。
- 未来稳定性的关键不是“多修几次”，而是“协议冻结 + 契约化 + 自动门禁 + 小步变更”。
- **合并门禁全文**：`.cursorrules/REAL_REDLINE_GATE.md`（与 `02`/`05`/`RED_LINES` 交叉引用，冲突时以该文件文首优先级为准）。

## 面向当前改动的补全文档

- `fromyou/REQUIREMENTS.md`：补充了本次改动后的问题清单与升级目标。
- `fromyou/SPECIFICATION.md`：补充了最新功能架构分层与实现链路（解析、存储、导出）。

