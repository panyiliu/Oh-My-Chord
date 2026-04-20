# 解析器模块规范

> 路径：`lib/parser/` | 依赖：`lib/layout/ugTypes.ts`, `lib/types.ts`

---

## 1. 模块职责

将用户输入的纯文本（UG 格式 paired-lines）解析为结构化的 `ParsedSongMeta` 对象，供预览、拖拽、转调、导出等模块消费。

---

## 2. 文件清单与职责

| 文件 | 行数 | 职责 |
|------|------|------|
| `parseChordly.ts` | 156 | 解析主入口：预处理 → 元数据提取 → 单元识别 → 段落组装 |
| `recognizeUnits.ts` | ~206 | 结构识别：逐行分类（空行/段落标题/和弦行/歌词行） |
| `chordRecognitionConfig.ts` | ~280 | 和弦识别正则构建、配置管理、tonal.js 回退 |
| `chordToken.ts` | ~15 | 纯重导出（历史遗留，应废弃） |
| `rawSectionBlocks.ts` | 270 | 原始文本按段落标签切分/拼合（拖拽排序用） |
| `mergeParsedSections.ts` | ~25 | 合并新旧段落（保留 ID 和顺序） |
| `ugParser.ts` | - | UG 风格解析：行内 `[Am]` 和弦、chord-lyric 配对 |

---

## 3. 解析管道

```
rawText (string)
    │
    ▼ applyRules(raw, rules)
    │   规则 "pipeBars": |Am G|C| → "Am    G    C"
    ▼
readMeta(normalized)
    │   提取 Title:/Artist:/Key:/Capo:/Speed:/Transpose: 行
    │   遇到第一个非元数据行停止
    │   返回 { title, artist, key, capo, speed, transposeMeta }
    ▼
recognizeUnits(normalized)
    │   逐行分类为 UgUnit:
    │   - emptyLine: 空行
    │   - sectionTitle: [Label]
    │   - CMdAe: 和弦行 + 歌词行配对
    │   返回 UgUnit[]
    ▼
unitsToSections(units)
    │   按 sectionTitle 分组为 Section
    │   每个 Section = { id, label, lines: LyricLine[] }
    │   每个 LyricLine = { lyric, chords: ChordPlacement[], chordSourceLine }
    ▼
ParsedSongMeta { title, artist, key, capo, speed, transposeMeta, sections }
```

---

## 4. 核心类型

### 4.1 解析器输入输出

```typescript
// 输入：纯文本字符串
// 支持格式：
//   Title: 歌名
//   Artist: 艺人
//   Key: Am
//   Capo: 2
//   [Verse 1]
//         Am           G     C
//   There's a place, where mercy reigns

// 输出
type ParsedSongMeta = {
  title: string;         // 默认 "未命名"
  artist: string;
  key?: string;
  capo?: number;
  speed?: string;
  transposeMeta?: string;
  sections: Section[];
};

type Section = {
  id: string;
  label: string;         // "Verse 1", "Chorus" 等
  lines: LyricLine[];
};

type LyricLine = {
  lyric: string;                        // 歌词文本
  chords: ChordPlacement[];             // 和弦位置
  chordSourceLine?: string;             // 原始和弦行（可选）
};

type ChordPlacement = {
  chord: string;       // "Am"
  charIndex: number;   // UTF-16 列偏移
};
```

### 4.2 结构识别单元

```typescript
type UgUnit =
  | { kind: "emptyLine" }
  | { kind: "sectionTitle"; title: string }
  | {
      kind: "CMdAe";
      chordLine: UgToken[];
      lyricLine: UgToken[];
    };

type UgToken =
  | { type: "chord"; value: string }
  | { type: "text"; value: string }
  | { type: "space"; value: string }
  | { type: "bar"; value: string };
```

### 4.3 段落块（拖拽用）

```typescript
type RawSectionBlock = {
  label: string;   // 段落标签，空串 = 前言/元数据区
  body: string;    // 该段正文（不含 [标签] 行）
};
```

---

## 5. 关键算法说明

### 5.1 管道预处理 (preprocessPipeBars)

将 `|Am G|C|` 格式转为空格分隔和弦行：
- 检测：行 trim 后以 `|` 开头和结尾，且长度 > 2
- 处理：去掉首尾 `|`，按 `|` 分割，trim 每个 part，用 4 空格连接

### 5.2 元数据提取 (readMeta)

- 跳过前导空行
- 逐行匹配 `title:` / `artist:` / `key:` / `capo:` / `speed:` / `tr.:` / `transpose:`（不区分大小写）
- 遇到第一个不匹配的行停止
- title 默认 "未命名"

### 5.3 行分类逻辑 (recognizeUnits)

```
对每一行：
  空行 → emptyLine
  [Label] → sectionTitle
  看起来像和弦行（和弦覆盖率 > 阈值）：
    下一行存在且非空/非段落标题 → 配对 (CMdAe with lyricLine)
    下一行不存在或为空/段落标题 → 纯和弦行 (CMdAe with empty lyricLine)
  其他：
    尝试转为和弦行（tryConvertLyricLineToChordLine）
    成功 → 纯和弦行
    失败 → 纯歌词行
```

### 5.4 段落块切分 (splitRawIntoSectionBlocks)

- 将 rawText 按独占行 `[标签]` 切分为 `RawSectionBlock[]`
- 第一个 `[标签]` 之前的内容归入 `{ label: "", body: "..." }`（前言/元数据）
- 空标签块用 `\u200b` (ZWSP) 占位，防止 trim 后消失

### 5.5 拖拽重排 (reorderRawSectionBlocksForDrag)

- 核心难点：解析器产出的 `sections.length` 通常 < `blocks.length`
  （因为元数据行被消费、空段落被忽略）
- 方案：只对尾部与 `sectionCount` 等长的块做拖拽，前缀块保持不动
- 空行间距通过 `sectionGapBeforeByBlock` 数组跟踪保留

---

## 6. 已知问题

| # | 问题 | 位置 | 严重度 | 说明 |
|---|------|------|--------|------|
| P1 | **生产代码残留 debug HTTP 请求** | `recognizeUnits.ts:159-184` | 紧急 | 每次遇到 chordOnly 行时向 localhost 发 HTTP 请求（最多 3 次），包含硬编码 session ID |
| P2 | **三套和弦正则互不一致** | `chordRecognitionConfig.ts` / `recognizeUnits.ts:5-7` / `chordRegex.ts` | 高 | 三处独立定义不同的和弦正则模式，可能导致同一文本在不同入口得到不同解析结果 |
| P3 | **硬编码阈值 0.75 与可配置阈值 0.6 不一致** | `recognizeUnits.ts:127` | 高 | 行分类使用的和弦覆盖率阈值是硬编码 0.75，而 `chordRecognitionConfig.ts` 的默认值是 0.6 |
| P4 | **序列化 round-trip 失败** | `serializeSongToRaw.ts` | 高 | 输出格式与解析器输入格式不兼容（缺 Title: 前缀、缺 key/capo 等元数据） |
| P5 | **chordToken.ts 纯重导出** | `chordToken.ts` | 低 | 历史遗留，所有消费者应直接从 `chordRecognitionConfig.ts` 导入 |
| P6 | **元数据解析只支持冒号格式** | `parseChordly.ts:82-93` | 中 | 只识别 `Title: xxx`，不识别 `Title xxx` 等变体 |

---

## 7. 重构要点

### 7.1 必做

1. **删除 debug 代码**（P1）：移除 `recognizeUnits.ts` 中的 `fetch()` 调用
2. **统一和弦识别正则**（P2）：所有位置统一使用 `chordRecognitionConfig.ts` 的 `isChordToken()` 和 `looksLikeChordLine()`
3. **使用可配置阈值**（P3）：`recognizeUnits.ts` 中的 0.75 替换为从 `chordRecognitionConfig` 读取
4. **修复序列化**（P4）：`serializeSongToRaw` 输出 `Title: xxx` / `Artist: xxx` 格式，包含所有元数据

### 7.2 应做

5. **废弃 `chordToken.ts`**（P5）：改为从 `chordRecognitionConfig.ts` 直接导入
6. **识别错误行号准确化**：`parseChordly.ts:150` 的 `throw new ParseChordlyError(1, ...)` 固定行号 1，应传递实际行号

### 7.3 可做

7. **元数据解析表驱动化**：将 6 个正则改为配置表，便于扩展
8. **段落块 gap tracking 优化**：减少 `splitRawIntoSectionBlocks` 重复调用

---

## 8. 参数参考

### 8.1 和弦识别配置

```typescript
// 默认和弦后缀正则（长后缀排在前面，避免短后缀先匹配）
DEFAULT_CHORD_SUFFIX_PART = String.raw`\([^)]+\)|add9sus4|maj9#11|...|7|6|5|4|2`;

// 默认行覆盖率阈值
DEFAULT_CHORD_LINE_RATIO = 0.6;

// tonal.js 回退
DEFAULT_USE_TONAL_FALLBACK = true;
TONAL_CHORD_TOKEN_MAX_LEN = 12;

// 括号注释行（如 "(3rd ending)"）
DEFAULT_PAREN_ANNOTATION_PATTERN = String.raw`^\([^)]*\)\s*$`;
```

### 8.2 段落块常量

```typescript
SECTION_RE = /^\[([^\]]+)\]\s*$/;
EMPTY_UNTAGGED_BLOCK_BODY = "\u200b";  // 空块占位
```

### 8.3 拖拽 gap 规则

- 首行就是段落标题时，不视为"段前空行"
- `sectionGapBeforeByBlock[i] === true` 表示该块前面有一个空行
- 拼合时 gap=true 用 `\n\n` 分隔，gap=false 用 `\n` 分隔
