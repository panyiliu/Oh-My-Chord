# MyChord 项目架构与能力全景（完整版）

## 1. 项目定位

MyChord 是一个基于 Next.js 的 Web 吉他和弦编辑系统，目标是打通完整链路：

`文本输入 -> 解析成结构化 IR -> 实时预览 -> 打印预览 -> 专业 PDF 导出`

并提供 URL 抓取能力（包括 Ultimate Guitar 的模拟抓取与人工验证流程）。

---

## 2. 技术栈总览

## 2.1 前端与应用框架

- Next.js 15（App Router，`app/` 路由体系）
- React 19
- TypeScript 5
- TailwindCSS 4（结合项目内自定义样式）

## 2.2 状态与交互

- Zustand（编辑器主状态、歌曲集合、UI 持久状态）
- dnd-kit（章节拖拽排序）

## 2.3 数据与存储

- Prisma + SQLite（服务端结构化存储）
- idb-keyval（浏览器侧轻量持久化）

## 2.4 抓取与导出引擎

- Playwright（服务器端浏览器能力）
  - URL 模拟抓取
  - PDF 导出（Chromium）

## 2.5 音乐能力与工具链

- tonal（移调相关）
- vitest + jsdom（单元与集成测试）
- eslint（静态检查）

---

## 3. 分层架构（分层开发模式）

本项目可抽象为 6 层：

1. **输入层（Raw Text）**
2. **语言层（Parser + Grammar）**
3. **语义层（IR / Section / Line / Chord Offset）**
4. **版式层（Layout Engine + Measure）**
5. **渲染层（Editor Preview / Print View / Export HTML）**
6. **输出层（Print / PDF / Fetch APIs）**

核心原则：上层只消费下层稳定协议，不跨层“偷数据”。

---

## 4. 核心目录与职责

## 4.1 `app/`（路由与 API 入口）

- `app/page.tsx`：主入口
- `app/print/[songId]/page.tsx`：打印预览页
- `app/api/fetch-from-url/route.ts`：抓取总入口，分发 API 模式与 simulate 模式
- `app/api/fetch-verify-status/route.ts`：UG 验证轮询状态
- `app/api/fetch-verify-open/route.ts`：手动打开验证窗口
- `app/api/export-pdf/route.ts`：导出 PDF
- `instrumentation.ts`：服务启动预热（如 Playwright headless warmup）

## 4.2 `components/chord-studio/`（业务 UI）

- `SongEditorShell.tsx`：编辑器主壳，整合输入、抓取、解析、实时预览、样式控制
- `ChordScoreSheet.tsx`：预览容器
- `StylePanel.tsx`：样式与打印控制
- `SectionDnDList.tsx`：段落拖拽排序
- `ug-print/UgScore.tsx`：版式布局与分页渲染核心
- `ug-print/UgPageContainer.tsx` / `UgLine.tsx`：页与行的渲染组件

## 4.3 `lib/parser/`（语法与解析）

- `parseChordly.ts`：主解析流程
- `chordToken.ts` / `chordRecognitionConfig.ts`：和弦 token 识别规则
- `mergeParsedSections.ts` / `rawSectionBlocks.ts`：段落结构合并

## 4.4 `lib/layout/`（排版内核）

- `layoutEngine.ts`：分页/分栏布局算法
- `measure.ts` / `offscreenMeasure.ts`：文本测量
- `ugTypes.ts`：布局相关类型

## 4.5 `lib/export/`（导出链路）

- `scoreBlocksToPrintableHtml.ts`：结构化数据转确定性 HTML/CSS
- `playwrightBrowserPool.ts`：浏览器实例池化与复用
- `professionalPdfTypes.ts`：导出类型定义

## 4.6 `lib/server/`（抓取与服务端流程）

- `ugSimulateFetch.ts`：UG 模拟抓取状态机与窗口复用
- `ugVerifyState.ts`：验证状态存储（idle/verifying/auto_resolving/verified/timeout/error）
- `fetchTabShared.ts`：抓取共享逻辑（域名识别、可用文本判定、HTML 解析）

## 4.7 `store/`

- `useStudioStore.ts`：全局业务状态（歌曲、样式、移调、持久化状态）

---

## 5. 端到端核心数据流

## 5.1 编辑与预览流

1. 用户在 `SongEditorShell` 输入 raw text
2. `parseSongChordly` 解析得到结构化 sections/lines/chords
3. 解析结果进入 store（并应用 transpose）
4. `ChordScoreSheet` / `UgScore` 消费结构化数据
5. `runLayout` 计算分页与分栏
6. 右侧实时预览渲染

## 5.2 打印预览流

1. 打开 `/print/[songId]`
2. 读取同一歌曲结构化数据和样式配置
3. `UgScore` 在打印配置（纸张、栏数、显示开关）下重新布局
4. 输出分页视图

## 5.3 导出 PDF 流

1. 前端发起 `POST /api/export-pdf`
2. 后端组装打印输入（raw/style/paper/margins/column/meta）
3. `scoreBlocksToPrintableHtml` 生成确定性 HTML/CSS
4. Playwright Chromium 加载并导出 PDF
5. 返回 `application/pdf`

## 5.4 URL 抓取流（普通网站）

1. 前端调用 `/api/fetch-from-url`（mode=api/simulate）
2. API 模式调用第三方抓取服务
3. simulate（非 UG）用 Playwright 直接抓取页面文本
4. 返回文本后替换编辑器 raw，并触发解析

## 5.5 URL 抓取流（UG 域名）

1. `/api/fetch-from-url` 识别 UG 域名后走 `ugSimulateFromUrlPost`
2. 先 headless 快路径尝试抓取
3. 若被拦截则进入 verify 状态机（auto_resolving -> verifying）
4. 需要人工时打开 headed 窗口
5. `fetch-verify-status` 轮询，验证通过后回传文本
6. 同步 cookies 到 headless，提升后续抓取稳定性

---

## 6. 关键实现方法（代码级）

## 6.1 UG 抓取稳定性方法

- Promise 链式互斥锁（`withUgLock`）避免并发污染
- persistent context（`.chordly-ug-bg` / `.chordly-ug-verify`）保持会话
- 路由拦截（广告/图片/跟踪资源）降低干扰
- 验证状态机 + 轮询 API + 手动开窗兜底
- headless 预热（冷启动前移）

## 6.2 布局与分页方法

- 统一通过 `runLayout` 计算页结构
- `createMeasure` 提供文本宽度测量
- 首屏 meta 预留高度参与布局预算
- 输出 `PageLayout[]` 再由组件层渲染

## 6.3 导出一致性方法

- 结构化输入（不是任意 HTML）
- 确定性模板输出
- 运行时记录布局页数，并通过 `pageRanges` 做导出页数上限
- 对账日志（layoutPagesCount / pdfPagesCount）

---

## 7. 当前已实现功能清单

1. 歌曲编辑（标题、艺人、raw 文本）
2. 实时解析与错误提示
3. 实时预览（和弦 + 歌词）
4. 段落拖拽排序
5. 移调与复原
6. 打印视图（独立路由）
7. 栏数控制（单栏/双栏等）
8. 字体步进、元信息显示开关
9. URL 抓取（API 模式、simulate 模式）
10. UG 复杂验证抓取流程（自动 + 人工）
11. 专业 PDF 导出
12. 解析/布局/导出相关测试集（Vitest）

---

## 8. 已建立的工程防线

- `docs/spec-v2/`：重做版完整规范
- `.cursor/rules/`：协议与回归规则约束
- **`.cursorrules/REAL_REDLINE_GATE.md`**：事故驱动合并门禁（五大域、流程六问、与 `.cursor/rules` 优先级）；与 `docs/total/02`、`05`、`RED_LINES` 交叉引用
- parser/layout/export 多层测试
- postmortem + ADR 文档沉淀

---

## 9. 架构层仍需持续优化点

1. 把 `StyleSnapshot` 在代码里彻底收敛为单一对象（避免局部样式漂移）
2. 预览和导出统一 token 流实现，进一步降低语义分叉风险
3. 完整 E2E 覆盖（多字体/多栏/长文档/UG 验证）进入 CI 强制门禁
4. 把“页面对账”变成接口级硬校验而非仅日志

---

## 10. 一句话总结

项目已经从“功能可用”进入“工程可控”阶段：  
核心价值不是多了几个按钮，而是打通了 **编辑-预览-打印-导出-抓取** 的闭环，并开始用协议和门禁替代经验式修补。

