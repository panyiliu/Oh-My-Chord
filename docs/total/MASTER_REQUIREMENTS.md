# ChordStudio 重构规范 - 总纲

> 日期：2026-04-15 | 状态：Draft | 基于源码深度审查

---

## 1. 项目定位

ChordStudio 是一个**浏览器端和弦谱编辑器**，复刻 Ultimate Guitar 的 Chords 编辑体验。

核心链路：**编辑（纯文本 paired-lines） → 实时预览 → 打印预览（含分栏） → 打印输出 PDF**。

---

## 2. 当前技术栈

| 层 | 技术 | 版本 |
|---|------|------|
| 框架 | Next.js (App Router) | 15.5 |
| UI | React | 19.1 |
| 语言 | TypeScript (strict) | 5.x |
| 样式 | Tailwind CSS | 4 |
| 状态管理 | Zustand | 5 |
| 拖拽 | @dnd-kit | latest |
| 数据库 | Prisma + SQLite | 6.19 |
| 客户端存储 | idb-keyval (IndexedDB) | latest |
| PDF 导出 | Playwright (服务端) | latest |
| 网页抓取 | Playwright (headless/headed) | latest |
| 音乐理论 | tonal | latest |
| 测试 | Vitest | latest |

---

## 3. 模块架构（当前）

```
app/
├── api/                    # API 路由
│   ├── db/                 # 曲库 CRUD (Prisma)
│   ├── export-pdf/         # Playwright PDF 导出
│   ├── fetch-from-url/     # URL 抓取入口
│   ├── fetch-verify-open/  # UG 验证窗口
│   └── fetch-verify-status/# 验证状态轮询
├── print/[songId]/         # 打印预览页
├── page.tsx                # 主页
└── layout.tsx              # 根布局

components/chord-studio/    # 所有 UI 组件
├── ChordStudioApp.tsx      # 根组件：加载、自动保存
├── SongEditorShell.tsx     # 编辑器壳（最大组件，714 行）
├── SongTable.tsx           # 曲库列表
├── Sidebar.tsx             # 左侧栏
├── SectionDnDList.tsx      # 段落拖拽排序
├── ChordScoreSheet.tsx     # 乐谱预览容器
├── ChordLineView.tsx       # 单行渲染
├── SectionHeadingView.tsx  # 段落标题渲染
├── StylePanel.tsx          # 样式控制面板
├── ImportModal.tsx         # 导入模态框
├── SettingsModal.tsx       # 设置模态框
├── SongPrintShell.tsx      # 打印页壳
├── ThemeRoot.tsx           # 主题提供者
├── SidebarLayoutControl.tsx# 侧栏布局控制
└── ug-print/               # UG 风格打印组件
    ├── UgLine.tsx
    ├── UgPageContainer.tsx
    └── UgScore.tsx

lib/
├── types.ts                # 核心类型定义
├── parser/                 # 解析器管道
│   ├── parseChordly.ts     # 主入口
│   ├── recognizeUnits.ts   # 结构单元识别
│   ├── chordRecognitionConfig.ts # 和弦识别配置
│   ├── chordToken.ts       # 重导出
│   ├── rawSectionBlocks.ts # 段落块切分/拼合
│   ├── mergeParsedSections.ts # 段落合并
│   └── ugParser.ts         # UG 风格解析
├── layout/                 # 布局引擎
│   ├── layoutEngine.ts     # 分栏分页引擎
│   ├── ugTypes.ts          # 布局类型
│   ├── measure.ts          # 文本测量
│   ├── offscreenMeasure.ts # 离屏测量
│   └── chordRegex.ts       # 和弦正则
├── transpose/              # 转调
│   ├── transposeSong.ts
│   ├── transposeChord.ts
│   ├── normalizeChordRoot.ts
│   └── transposePcStable.ts
├── export/                 # 导出
│   ├── playwrightBrowserPool.ts
│   ├── professionalPdfTypes.ts
│   └── scoreBlocksToPrintableHtml.ts
├── storage/
│   └── chordDb.ts          # IndexedDB + /api/db
└── ...各种工具函数

store/
└── useStudioStore.ts       # Zustand 全局状态（唯一数据源）
```

---

## 4. 数据流总览

```
用户输入文本
    │
    ▼
parseSongChordly(rawText)          ← lib/parser/
    │  预处理(pipeBars) → 元数据提取 → recognizeUnits → unitsToSections
    ▼
ParsedSongMeta { title, artist, key, capo, sections[] }
    │
    ▼
Zustand Store (upsertSong)         ← store/useStudioStore.ts
    │  song.rawText + song.sections 作为双源存储
    ▼
自动持久化 (debounce 800ms)
    │  store → persistFromStore → saveDb (IndexedDB + /api/db)
    ▼
组件消费
    ├── ChordScoreSheet ← rawText → recognizeUnits → UgScore → 渲染
    ├── SectionDnDList  ← song.sections + draftRaw → 拖拽排序
    ├── StylePanel      ← song.style → 样式控制
    └── 打印/PDF        ← rawText → HTML → Playwright page.pdf()
```

---

## 5. 文档索引

| 文档 | 路径 | 内容 |
|------|------|------|
| 主需求文档（本文） | [MASTER_REQUIREMENTS.md](MASTER_REQUIREMENTS.md) | 项目定位、架构、模块总览、红线 |
| 解析器模块 | [MODULE_PARSER.md](MODULE_PARSER.md) | 解析管道、类型、已知问题 |
| 布局引擎模块 | [MODULE_LAYOUT.md](MODULE_LAYOUT.md) | 分栏分页、文本测量、排版 |
| 状态管理模块 | [MODULE_STATE.md](MODULE_STATE.md) | Zustand store、数据一致性 |
| 渲染组件模块 | [MODULE_RENDERING.md](MODULE_RENDERING.md) | 组件结构、渲染管线、交互 |
| 持久化与存储模块 | [MODULE_PERSISTENCE.md](MODULE_PERSISTENCE.md) | IndexedDB、API、导入导出 |
| 转调模块 | [MODULE_TRANSPOSE.md](MODULE_TRANSPOSE.md) | 转调逻辑、和弦规范化 |
| 已知问题与重构计划 | [ISSUES_AND_REFACTOR_PLAN.md](ISSUES_AND_REFACTOR_PLAN.md) | Bug 清单、代码异味、重构优先级 |
| 红线限制与禁区 | [RED_LINES.md](RED_LINES.md) | 不可触碰的约束、回归测试矩阵 |
| **事故驱动合并门禁** | [../../.cursorrules/REAL_REDLINE_GATE.md](../../.cursorrules/REAL_REDLINE_GATE.md) | 五大域红线、流程六问、与 `.cursor/rules` 优先级；与 `02`/`05`/`RED_LINES` 交叉引用 |

---

## 6. 当前核心问题总结

### 6.1 架构层面

| # | 问题 | 严重度 | 影响 |
|---|------|--------|------|
| A1 | 双源存储（rawText + sections）一致性脆弱 | 高 | 拖拽/编辑后可能出现不同步 |
| A2 | SongEditorShell 职责过重（714 行，17 个 useState） | 高 | 难以维护、测试 |
| A3 | 三套独立和弦正则互不一致 | 高 | 解析结果可能因入口不同而不同 |
| A4 | fromyou 规范与实际实现存在重大偏离 | 高 | 规范要求用 ChordSheetJS，实际用自定义解析器 |

### 6.2 代码质量

| # | 问题 | 严重度 | 位置 |
|---|------|--------|------|
| C1 | 生产代码中残留 debug HTTP 请求 | 紧急 | recognizeUnits.ts |
| C2 | 序列化不保持 round-trip（缺元数据、格式不匹配） | 高 | serializeSongToRaw.ts |
| C3 | 大量 `as Record<string, unknown>` 不安全类型断言 | 中 | SongEditorShell.tsx |
| C4 | `window.prompt` / `window.confirm` 阻塞式 UI | 中 | 多处 |
| C5 | `defaultStyleConfig()` 每次渲染创建新对象 | 低 | 多处 |

### 6.3 用户报告的问题

| # | 问题 | 根因 |
|---|------|------|
| U1 | 段落拖拽多次后多出空行 | rawSectionBlocks gap tracking 不精确 |
| U2 | 段落菜单的增减空行功能需删除 | 需求变更 |

---

## 7. 重构目标

1. **统一数据源**：消除 rawText 与 sections 的双源矛盾，建立单一可信数据模型
2. **拆分大组件**：SongEditorShell 拆为多个职责清晰的子组件/hooks
3. **统一和弦识别**：所有和弦判断走同一套正则系统
4. **修复已知 Bug**：拖拽空行、序列化 round-trip、debug 代码清理
5. **提升可测试性**：核心逻辑与 UI 分离，关键路径有单元测试
6. **增强鲁棒性**：类型安全、错误边界、边界条件处理

---

## 8. 重构原则

1. **不改功能范围**：本次重构不改产品功能，只改代码结构和质量
2. **小步提交**：每个重构步骤独立可验证，不出大爆炸式重写
3. **测试先行**：修改前先补测试，修改后测试必须通过
4. **渐进式**：可以分阶段进行，每阶段结束后系统可用
5. **规范与 fromyou 对齐**：最终目标架构向 fromyou/SPECIFICATION.md 靠拢

---

## 9. 不在本次重构范围

- 不替换技术栈（不换框架/库）
- 不新增产品功能
- 不重做 UI 设计
- 不删除 UG 抓取功能（尽管 fromyou 规范未要求）
- 不删除服务端 PDF 导出（尽管 fromyou 规范建议只用 window.print）
- 不引入 ChordSheetJS 替换自定义解析器（可作为后续迭代）
