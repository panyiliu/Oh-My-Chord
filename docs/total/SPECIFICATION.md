# MyChord Studio - 技术规范

> 日期：2026-04-15 | 状态：Updated（已对齐当前实现） | 配套需求文档：[REQUIREMENTS.md](REQUIREMENTS.md)

---

## 0. 改动摘要（补全）

本规范已按当前代码补齐，关键变化如下：

- 解析链路由 `ChordSheetJS UltimateGuitarParser` 升级为自研 parser（`parseSongChordly` + `recognizeUnits`）
- 持久化由 `localStorage/IndexedDB` 升级为 `前端 store -> /api/db -> Prisma(SQLite)`，并落地 `data/scores/*.json`
- 导出由“仅浏览器打印”升级为“浏览器打印 + `/api/export-pdf` 专业导出（Playwright）”
- 曲谱管理升级为资源化 API（`/api/scores`、`/api/scores/[id]`、`copy/move`）

---

## 1. 架构总览

```
┌──────────────────────────────────────────────────────────┐
│                    主页面（编辑页）                         │
│  ┌──────────────────┐  ┌────────────────────────────┐   │
│  │    编辑器 (左)     │  │    实时预览 (右)             │   │
│  │                  │  │                            │   │
│  │  等宽 textarea    │  │  Song → 两行渲染器           │   │
│  │  纯文本输入/输出   │  │  和弦行 + 歌词行 独立渲染     │   │
│  │  + 元信息表单      │  │                            │   │
│  └────────┬─────────┘  └─────────────┬──────────────┘   │
│           │                          │                   │
│           └─── 纯文本 ──→ parseSongChordly ──→ Song ───────┘   │
│                                                          │
│                [Toolbar: 转调/字号/打印]                    │
└────────────────────────────────┬─────────────────────────┘
                                 │
                                 ▼
┌──────────────────────────────────────────────────────────┐
│               打印预览页（新 Tab）                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │  轻量工具条: 分栏/纸张/元信息开关/字号/打印          │  │
│  └────────────────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────────┐  │
│  │  Song → 两行渲染器（同引擎）                        │  │
│  │  浏览器打印 / 服务端 Playwright 导出               │  │
│  └────────────────────────────────────────────────────┘  │
└────────────────────────────────┬─────────────────────────┘
                                 │
                                 ▼
                window.print() / /api/export-pdf → PDF
```

数据流：**纯文本 → parseSongChordly/normalize → Song → 两行渲染器 → 预览/打印/PDF**。

所有消费端（预览、打印、导出）共享同一个 Song 对象和同一个渲染器。

### 1.1 功能架构（模块分层）

1. **UI 层（`components/chord-studio/*`）**：编辑器、曲库表格、侧边栏、打印页壳。
2. **状态层（`store/useStudioStore.ts`）**：单一状态源、筛选排序、编辑行为、转调、落盘状态提示。
3. **领域层（`lib/parser`、`lib/layout`、`lib/transpose`）**：解析、排版、转调、序列化。
4. **持久化层（`lib/storage/chordDb.ts` + `/api/db`）**：前端快照读写、服务端标准化与迁移。
5. **服务层（`/api/scores*`、`/api/export-pdf`、`lib/server/*`）**：曲谱资源 API、文件落盘、PDF 导出。
6. **数据层（Prisma + SQLite + `data/scores`）**：关系索引与文件实体并存。

---

## 2. ChordSheetJS 集成

### 2.1 使用的库

`npm install chordsheetjs`

### 2.2 使用范围

只用以下能力：

| 能力 | API | 用途 |
|------|-----|------|
| UG 格式解析 | `new UltimateGuitarParser().parse(text)` | 纯文本 → Song 对象 |
| 和弦转调 | `song.transpose(delta)` | 全曲半音升降 |
| 和弦列表 | `song.getChords()` | 提取不重复和弦名 |
| 序列化 | `serialize(song)` / `deserialize(obj)` | Song ↔ JSON 持久化 |
| 和弦解析 | `Chord.parse(name)` | 验证/规范化和弦名 |

**不用**它的 HTML formatter（`HtmlTableFormatter` / `HtmlDivFormatter`），渲染完全由自定义两行渲染器负责。

### 2.3 Song 数据模型（ChordSheetJS 内置）

```
Song
  lines: Line[]
  metadata: Metadata           // title, artist, key, capo, ...

  Line
    items: (ChordLyricsPair | Tag)[]
    type: 'verse' | 'chorus' | 'bridge' | 'part' | 'none'

  ChordLyricsPair              // 核心数据单元
    chords: string             // "Am"
    lyrics: string | null      // "There's a place,"
    chordObj: Chord | null     // 懒解析的 Chord 对象

  Tag                          // Section 标题等
    name: string               // "start_of_verse"
    value: string              // "Verse 1"
```

**关键**：`ChordLyricsPair` 把和弦和歌词**分开存储**。一个 ChordLyricsPair 是"一个和弦 + 它对应的歌词片段"，一行可能有多个 ChordLyricsPair。

例如输入：
```
      Am           G
There's a place, where mercy
```

解析为（同一行内 3 个 ChordLyricsPair）：

| # | chords | lyrics |
|---|--------|--------|
| 1 | `"Am"` | `"There's a "` |
| 2 | `"G"` | `"place, "` |
| 3 | `""` | `"where mercy"` |

这是 ChordSheetJS 的核心设计——它通过空格对齐自动将和弦行"切分"为多个 pair，每个 pair 的 lyrics 是对应位置下的歌词片段。

---

## 3. 渲染规范：两行独立渲染

### 3.1 为什么不用 Route B（单 token 流 + 抬升）

旧规范采用"单 token 流"方案：把和弦 span 插入到歌词字符串内部，用 `position: relative; top: -X` 抬升。

这个方案有一个致命问题：**和弦名混入歌词文本**。导致：
- 复制歌词 → `There's a plAmace, where meGrcy reCigns and never diFes`
- 复制全文 → 和弦和歌词混在一起，不再是 UG 的两行分离格式
- 转调后文本导出 → 旧的和弦名残留在歌词中

### 3.2 新方案：两行独立渲染

每个 ChordLyricsPair 渲染为**上下两行**，通过 CSS 对齐：

```html
<div class="cs-pair">
  <div class="cs-chord-row">Am</div>
  <div class="cs-lyric-row">There's a </div>
</div>
<div class="cs-pair">
  <div class="cs-chord-row">G</div>
  <div class="cs-lyric-row">place, </div>
</div>
<div class="cs-pair">
  <div class="cs-chord-row"> </div>
  <div class="cs-lyric-row">where mercy</div>
</div>
```

**行内排列**：所有 `.cs-pair` 在同一行内 `display: inline-block` 水平排列，自然形成两行。

```css
.cs-line {
  display: flex;
  flex-wrap: wrap;        /* 窄容器时自动换行 */
  align-items: flex-start;
}

.cs-pair {
  display: inline-flex;
  flex-direction: column;  /* 和弦在上，歌词在下 */
}
```

### 3.3 对齐原理

等宽字体下，每个字符宽度相同。ChordLyricsPair 的 lyrics 片段的字符数 = 视觉宽度。和弦名上方的 chord-row 宽度 = 和弦名长度。当 chord 长度 < lyrics 长度时，chord-row 不够宽怎么办？

**解决方案**：每个 `.cs-pair` 的宽度由 lyrics-row 决定（`min-width: fit-content`），chord-row 在上方自然对齐。不需要额外 padding。

如果 chord 比 lyrics 宽（如 `F#m7b5` 对应 `"a "`），chord-row 会撑宽 pair，但这是预期行为——UG 也有这种效果。

### 3.4 DOM 结构（完整行）

```html
<!-- 一行完整渲染 -->
<div class="cs-line">
  <!-- 前导空白 pair（空和弦 + 空歌词 = 视觉前导空格） -->
  <div class="cs-pair cs-spacer">
    <div class="cs-chord-row">&nbsp;</div>
    <div class="cs-lyric-row">&nbsp;</div>
  </div>
  <!-- 有和弦的 pair -->
  <div class="cs-pair">
    <div class="cs-chord-row">Am</div>
    <div class="cs-lyric-row">There's a </div>
  </div>
  <div class="cs-pair">
    <div class="cs-chord-row">G</div>
    <div class="cs-lyric-row">place, </div>
  </div>
  <!-- 无和弦的 pair -->
  <div class="cs-pair">
    <div class="cs-chord-row">&nbsp;</div>
    <div class="cs-lyric-row">where mercy reigns and never dies</div>
  </div>
</div>
```

### 3.5 换行行为

- `.cs-line` 使用 `display: flex; flex-wrap: wrap`
- 窄容器时 pair 自然换行到下一行
- 换行后每个 pair 内部的和弦-歌词对齐关系不变
- 禁止：祖先链路使用 `overflow: hidden`（防削头）

### 3.6 Section 标题渲染

```html
<div class="cs-section-header">VERSE 1</div>
```

样式：独立行，加粗，上间距 `1.5em`，下间距 `0.5em`。

### 3.7 纯和弧行渲染

ChordLyricsPair.lyrics 为空时，lyric-row 渲染为 `&nbsp;` 或空，保持行高。

---

## 4. 转调实现

### 4.1 使用 ChordSheetJS 内置转调

```typescript
import { UltimateGuitarParser, ChordsOverWordsFormatter } from 'chordsheetjs';

// 解析
const parser = new UltimateGuitarParser();
let song = parser.parse(text);

// 转调（+2 半音）
song = song.transpose(2, { normalizeChordSuffix: true });

// 转回纯文本（用于更新编辑器）
const formatter = new ChordsOverWordsFormatter();
const newText = formatter.format(song);
```

### 4.2 转调后同步编辑器

转调后需要把 Song 对象**转回纯文本**更新到 textarea。使用 ChordSheetJS 的 `ChordsOverWordsFormatter`，它会自动重建带空格对齐的 paired-lines 文本。

### 4.3 和弦偏好

- `song.useAccidental('#')` — 全部用升号
- `song.useAccidental('b')` — 全部用降号
- 转调时通过 `transpose(delta, { accidental: '#' })` 控制

---

## 5. 复制/导出实现

### 5.1 复制全文

使用 `ChordsOverWordsFormatter` 将 Song 对象格式化为 paired-lines 纯文本，与 UG 复制出来的格式一致：

```
[Verse 1]
          Am           G     C                F
There's a place, where mercy reigns and never dies
```

### 5.2 复制纯歌词

遍历 Song.lines，提取每个 ChordLyricsPair.lyrics，拼接为纯文本。歌词中不包含任何和弦名。

### 5.3 导出持久化

使用 `serialize(song)` 将 Song 序列化为 JSON，存入 localStorage。加载时用 `deserialize(obj)` 还原。

---

## 6. StyleSnapshot

所有影响排版的因素统一管理，预览与打印共享：

```typescript
interface StyleSnapshot {
  // 字体（等宽，保证空格对齐）
  fontFamily: string         // "'Consolas', 'Monaco', 'Courier New', monospace"
  fontSizePx: number         // 16
  fontWeight: number         // 400
  lineHeight: number         // 1.6

  // 和弦样式
  chordFontWeight: number    // 700
  chordColor: string         // "#1a73e8" 或用户主题色

  // 排版
  letterSpacingPx: number    // 0

  // 间距
  sectionGapEm: number       // 1.5  (section 标题上方)
  pairGapPx: number          // 2    (chord-row 与 lyric-row 间距)
}
```

**关键变化**：不再区分 lyricFontFamily 和 chordFontFamily。整个预览使用等宽字体，保证空格对齐一致性。

**禁止**：预览和打印使用不同的 StyleSnapshot 默认值。

---

## 7. 打印预览

### 7.1 打印预览页

新 Tab 打开 `/print`，通过 sessionStorage 传递 Song JSON。

### 7.2 分栏实现

使用 CSS `column-count` + `column-fill: auto`：

```css
@media print {
  .cs-print-body {
    column-count: var(--columns);
    column-gap: 2em;
    column-fill: auto;     /* 最后一页不强制平衡，自然紧凑 */
  }
}
```

**分栏切换**：通过修改 CSS 变量 `--columns` 实现（1/2/3/4），JS 修改后浏览器自动重排。

### 7.3 分栏边界处理

- Section 标题：`break-after: avoid`（防止标题出现在栏/页末尾孤立）
- `.cs-line`：默认允许跨栏断裂（`break-inside: auto`），不强制 `avoid`（防空洞）
- 栏容器：`min-width: 0`（防溢出，grid 场景下必需）

### 7.4 纸张设置

```css
@page {
  size: A4;              /* 或 Letter */
  margin: 15mm 12mm;
}
```

切换纸张：动态修改 `@page` 的 `size` 值（通过 JS 注入 style sheet）。

### 7.5 打印输出

```javascript
function handlePrint() {
  window.print();
}
```

Chrome 打印对话框 → 另存为 PDF，即得到最终输出。

### 7.6 打印态样式清理

```css
@media print {
  .cs-print-toolbar { display: none; }
  .cs-page-number   { display: none; }
  body { background: white; }
}
```

---

## 8. 页面 UI 结构

### 8.1 主页面布局

```
┌─────────────────────────────────────────────────────────┐
│  [Header Toolbar]                                        │
│  Title | Artist | [Transpose -][+] [Font -][+] [Print]  │
├─────────────────────────┬───────────────────────────────┤
│                         │                               │
│     编辑器 (左栏)        │     实时预览 (右栏)            │
│                         │                               │
│   等宽 textarea          │   两行独立渲染                 │
│   元信息表单             │   和弦行 + 歌词行              │
│                         │   Section 高亮                 │
│                         │                               │
├─────────────────────────┴───────────────────────────────┤
│  [Used Chords]  Am  G  C  F  Dm  ...                    │
└─────────────────────────────────────────────────────────┘
```

### 8.2 打印预览页布局

```
┌─────────────────────────────────────────────────────────┐
│  [Print Toolbar]                                         │
│  Columns: [1][2][3][4]  Paper: [A4|Letter]              │
│  [x] Show Meta  Font: [-][+]  [Print]                   │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │              打印预览纸张区域                     │   │
│  │                                                 │   │
│  │  Title: At The Cross        Artist: Chris Tomlin│   │
│  │  Key: Am  Capo: 0                               │   │
│  │                                                 │   │
│  │  VERSE 1                                         │   │
│  │      Am          G      C           F           │   │
│  │  There's a place, where mercy reigns...         │   │
│  │                     ...                         │   │
│  │                                      Page 1 of 2│   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### 8.3 快捷键

| 快捷键 | 功能 |
|--------|------|
| Ctrl/Cmd + Z | Undo |
| Ctrl/Cmd + Shift + Z | Redo |
| Ctrl/Cmd + S | 保存（localStorage） |
| Ctrl/Cmd + P | 打开打印预览页 |

---

## 9. 禁区

以下改动被标记为高风险，触碰前必须验证全部回归用例：

1. 修改 `.cs-line` 或 `.cs-pair` 的 `display` / `flex` / `white-space` 属性
2. 将和弦名插入到歌词文本内部（破坏两行分离原则）
3. 在抬升和弦的祖先链路使用 `overflow: hidden`
4. 修改字体为非等宽字体（破坏空格对齐）
5. 修改双栏容器结构或 shrink 约束
6. 引入 inline chord 语法解析

---

## 10. 测试矩阵（最小集合）

任何影响排版/打印的改动，必须验证以下用例：

### 10.1 解析器测试（ChordSheetJS 覆盖，需补充边界）

| # | 用例 | 输入 | 预期 |
|---|------|------|------|
| PA1 | 标准配对 | 和弦行 + 歌词行 | ChordLyricsPair 数组，chords 和 lyrics 分离 |
| PA2 | 纯和弦行 | 和弦行 + Section | lyrics 为空或 null |
| PA3 | 纯歌词行 | 歌词行（无前导和弦行） | chords 为空字符串 |
| PA4 | 小节线 | `\|Am  G\|C\|` | chords=[Am, G, C]，`|` 被剥离 |
| PA5 | 空行跳过 | 空行 | 不产出 ChordLyricsPair |
| PA6 | 连续和弦行 | 和弦行 + 和弦行 | 两个独立的纯和弦行 |
| PA7 | Section 后和弦行 | `[Verse]` + 和弦行 + 歌词行 | start_of_verse Tag + paired line |
| PA8 | 密集和弦 | 每 1-2 字一个和弦 | 多个短 ChordLyricsPair |

### 10.2 渲染/排版测试

| # | 用例 | 关注点 |
|---|------|--------|
| R1 | LongChordName | `F#m7b5/G#` 不溢出 pair 容器 |
| R2 | DenseChords | 每 1-2 字一个和弦，换行后每个 pair 内部对齐不变 |
| R3 | ChordAtStart | 行首和弦 pair 正确渲染 |
| R4 | ChordAtEnd | 行尾和弦不溢出 |
| R5 | PureChordLine | 无歌词时 lyric-row 保留行高不塌陷 |
| R6 | CJKMixed | 中英混排（CJK 字符占 2 列）不断行异常 |
| R7 | NarrowColumns | 窄宽双栏/三栏不溢出 |
| R8 | 复制歌词纯净 | 从预览复制歌词，不含任何和弦名 |

### 10.3 打印测试

| # | 用例 | 关注点 |
|---|------|--------|
| T1 | 单栏 A4 | 分页正确，无削头 |
| T2 | 双栏 A4 | column-fill: auto，末页紧凑 |
| T3 | 栏数 1→2→3→2→1 | 切换后布局稳定，不残留 |
| T4 | 页数一致性 | 预览页数 = 打印页数，无空白尾页 |
| T5 | 首行有和弦 | 第一页第一行和弦不削头 |

### 10.4 转调测试

| # | 用例 | 关注点 |
|---|------|--------|
| TR1 | 标准转调 | `song.transpose(2)` 后所有和弦正确升 2 半音 |
| TR2 | 含 bass note | `C/E` 转调后 bass note 也转调 |
| TR3 | 复杂和弦 | `F#m7b5` 转调后 suffix 保持不变 |
| TR4 | 转调后导出文本 | `ChordsOverWordsFormatter.format()` 输出正确对齐 |
| TR5 | 转调后歌词纯净 | 转调前后歌词文本完全不变 |

---

## 11. 技术选型

| 模块 | 选型 | 说明 |
|------|------|------|
| 框架 | Next.js 15 + React 19 | App Router |
| 和弦解析/转调 | ChordSheetJS (`chordsheetjs`) | UltimateGuitarParser + Song.transpose() |
| 编辑器 | 原生 `<textarea>` | 最小化依赖，paired-lines 不需要富文本 |
| 样式 | CSS Modules | 隔离性 + 可维护性 |
| 打印 | CSS @media print + column-count | 浏览器原生能力 |
| 存储 | localStorage | Song JSON 序列化 |
| 测试 | Vitest + Playwright | 单测 + E2E |

---

## 12. 历史坑位对策

基于之前的打印/PDF 问题复盘，Phase 1 的应对策略：

| 坑 | 根因 | 对策 |
|----|------|------|
| 双栏溢出 | column 容器 shrink 约束缺失 | `min-width: 0` + `column-fill: auto` |
| 预览页数 ≠ 打印页数 | CSS margin/padding 在 print media 下差异 | `@page` 严格控制，不在 print 态添加额外间距 |
| 和弦削头 | 负 top + overflow:hidden | 不用负 top，两行独立渲染，禁止 overflow:hidden |
| 和弦混入歌词 | 单 token 流方案把和弦 span 插入歌词 | 两行独立渲染，chord 和 lyric 分离存储 |
| CSS 修一处坏一处 | 样式散落 | StyleSnapshot 统一管理 |
| 空白尾页 | column-fill: balance | 使用 `column-fill: auto` |

Phase 1 不引入服务器端 Playwright/PDF，所有输出来源为 `window.print()`，消除了"预览引擎 vs PDF 分页器是两套系统"的根本矛盾。

---

<!-- DOCSYNC_ARCH_START -->
<!-- DOCSYNC_HASH: a4f490cec66680de2543ce1f0ed4142e17dd151c51f2ecd66e9f4b15842db044 -->
### 文字架构图（自动生成，S1：端到端主干）

```mermaid
flowchart TD
  A[Editor Input\npaired-lines + meta form]
  B[Parse Pipeline\nparseSongChordly + recognizeUnits]
  C[Render Layout\nlayout engine + StyleSnapshot]
  D[Live Preview\nsame IR + multi-line render]
  E[Print Preview\nmulti-column relayout]
  F[Export PDF\nIR -> printable HTML/CSS -> Playwright -> PDF]
  G[UG Template Detect + Parse\nugSourceParser + template prefs]
  H[URL/HTML Meta Fetch + Backfill\nextract TITLE/ARTIST/KEY/CAPO (no parse block)]
  I[TMP RAW Dump Cache\ndebug落盘 + view/stats]
  A --> B
  A --> G
  A --> H
  B --> C
  C --> D
  D --> E
  E --> F
  G --> B
  H --> B
  H --> I
```
<!-- DOCSYNC_ARCH_END -->
