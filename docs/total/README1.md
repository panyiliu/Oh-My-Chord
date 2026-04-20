# ChordStudio 重构规范文档索引

> 日期：2026-04-15 | 基于完整代码审查

---

## 文档结构

本目录包含 ChordStudio 项目的完整重构规范，分为以下文档：

### 📋 [MASTER_REQUIREMENTS.md](MASTER_REQUIREMENTS.md)
**总纲文档**
- 项目定位与技术栈
- 模块架构总览
- 数据流总览
- 核心问题总结
- 重构目标与原则

### 📦 模块文档

#### [MODULE_PARSER.md](MODULE_PARSER.md)
**解析器模块**
- 解析管道流程
- 核心类型定义
- 关键算法说明
- 已知问题与修复方案

#### [MODULE_LAYOUT.md](MODULE_LAYOUT.md)
**布局引擎模块**
- 分栏分页算法
- 文本测量机制
- 与渲染组件的关系

#### [MODULE_STATE.md](MODULE_STATE.md)
**状态管理模块**
- Zustand 状态结构
- Actions 清单
- 双源存储矛盾分析
- 持久化策略

#### [MODULE_RENDERING.md](MODULE_RENDERING.md)
**渲染组件模块**
- 组件树结构
- 核心组件详解
- 渲染管线
- 已知问题清单

#### [MODULE_PERSISTENCE.md](MODULE_PERSISTENCE.md)
**持久化与存储模块**
- 存储架构
- 数据模型
- 导入导出机制

#### [MODULE_TRANSPOSE.md](MODULE_TRANSPOSE.md)
**转调模块**
- 转调流程
- 核心算法
- 测试用例

### 🚨 重要文档

#### [ISSUES_AND_REFACTOR_PLAN.md](ISSUES_AND_REFACTOR_PLAN.md)
**已知问题与重构计划**
- P0 紧急问题（debug 代码等）
- P1 高优先级问题
- P2 中优先级问题
- P3 低优先级问题
- 分阶段重构计划
- 测试矩阵

#### [RED_LINES.md](RED_LINES.md)
**红线限制与禁区**
- 数据完整性红线
- 渲染一致性红线
- 解析一致性红线
- UI 交互红线
- 禁止的代码模式
- 回归测试矩阵

---

## 快速导航

### 我是开发者，想了解...

**...如何开始重构？**
→ 阅读 [MASTER_REQUIREMENTS.md](MASTER_REQUIREMENTS.md) 的第 8 节"重构原则"

**...当前有哪些严重 Bug？**
→ 查看 [ISSUES_AND_REFACTOR_PLAN.md](ISSUES_AND_REFACTOR_PLAN.md) 的第 1 节"紧急问题"

**...解析器是如何工作的？**
→ 阅读 [MODULE_PARSER.md](MODULE_PARSER.md) 的第 3 节"解析管道"

**...为什么有 rawText 和 sections 双源？**
→ 查看 [MODULE_STATE.md](MODULE_STATE.md) 的第 4.1 节"双源存储矛盾"

**...哪些代码不能碰？**
→ 阅读 [RED_LINES.md](RED_LINES.md) 完整文档

**...如何验证我的修改没有破坏功能？**
→ 查看 [RED_LINES.md](RED_LINES.md) 的第 7 节"回归测试矩阵"

### 我是 Code Reviewer

每次 PR 审查请参考：
1. [RED_LINES.md](RED_LINES.md) 第 8 节"代码审查清单"
2. 确认修改的模块文档中的"已知问题"部分
3. 验证相关测试矩阵

---

## 文档维护

### 更新频率
- 每次重大重构后更新本文档
- 发现新问题时添加到 `ISSUES_AND_REFACTOR_PLAN.md`
- 修改红线限制需团队评审

### 版本历史
- v1.0 (2026-04-15): 初始版本，基于完整代码审查

---

## 与原有文档的关系

### 原有文档位置
- `docs/fromyou/REQUIREMENTS.md` - 原始需求文档
- `docs/fromyou/SPECIFICATION.md` - 原始技术规范
- `docs/01_ARCHITECTURE_AND_CAPABILITIES_FULL.md` - 架构文档
- `docs/02_PITFALLS_PATCH_HISTORY_AND_ROOT_CAUSE.md` - 历史坑位

### 本目录的定位
- **增量文档**：补充模块级别的详细规范
- **问题导向**：聚焦当前已知问题和重构计划
- **可执行**：包含具体的测试矩阵和红线限制

### 差异说明
- `fromyou/SPECIFICATION.md` 描述的理想架构使用 ChordSheetJS
- 本目录文档基于**当前实际实现**，不假设技术栈变更
- 重构目标向 fromyou 规范靠拢，但保持渐进式

---

## 联系与反馈

如发现文档与实际代码不符，或有建议补充：
1. 提交 Issue 标注"refactor-spec"
2. 或直接修改并提交 PR
