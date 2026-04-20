# 布局引擎模块规范

> 路径：`lib/layout/` | 依赖：无外部依赖，被 `components/chord-studio/` 消费

---

## 1. 模块职责

负责和弦谱的分栏分页布局计算，将解析后的结构化数据渲染为符合打印要求的视觉布局。支持单栏/双栏模式、自动分页、文本测量。

---

## 2. 文件清单

| 文件 | 职责 |
|------|------|
| `layoutEngine.ts` | 主布局引擎：单栏/双栏分页计算 |
| `ugTypes.ts` | 布局相关类型定义（UgToken, UgUnit, UgScore, UgPage 等） |
| `measure.ts` | 文本测量工具（字符宽度计算） |
| `offscreenMeasure.ts` | 离屏 DOM 测量 |
| `chordRegex.ts` | 和弦正则（与 parser/chordRecognitionConfig.ts 有重叠） |

---

## 3. 核心类型

```typescript
// 布局单元
type UgToken = 
  | { type: "chord"; value: string }
  | { type: "text"; value: string }
  | { type: "space"; value: string }
  | { type: "bar"; value: string };

type UgUnit =
  | { kind: "emptyLine" }
  | { kind: "sectionTitle"; title: string }
  | { kind: "CMdAe"; chordLine: UgToken[]; lyricLine: UgToken[] };

// 分页布局
type UgScore = {
  pages: UgPage[];
};

type UgPage = {
  columns: UgColumn[];
};

type UgColumn = {
  units: UgUnit[];
  height: LayoutUnit;
};

type LayoutUnit = number; // 像素高度
```

---

## 4. 布局算法说明

### 4.1 分栏流程

```
UgUnit[] (解析后单元列表)
    │
    ▼ 计算每个单元高度
    │   - sectionTitle: 标题字体高度 + 上下边距
    │   - CMdAe: 和弦行高度 + 歌词行高度 + 行间距
    │   - emptyLine: 基线高度
    ▼
累加高度，按页面容量分页
    │   - 单栏模式：直接累加
    │   - 双栏模式：两列并行填充
    ▼
UgScore { pages: UgPage[] }
```

### 4.2 文本测量

- **目的**：精确计算每个 token 的像素宽度，用于换行决策
- **方法**：
  - 使用 Canvas API 或离屏 DOM 元素测量
  - 缓存测量结果避免重复计算
  - 支持不同字体族/字号

### 4.3 换行策略

- `flex-wrap: wrap` 允许自然换行
- 每个 chord-lyric pair 作为原子单位
- 不打断 chord-lyric 配对

---

## 5. 已知问题

| # | 问题 | 严重度 | 说明 |
|---|------|--------|------|
| L1 | 布局引擎与预览渲染分离 | 中 | `lib/layout/layoutEngine.ts` 计算分页，但预览组件不一定严格遵循 |
| L2 | 测量精度依赖字体加载 | 低 | 如果字体未加载完成，测量值可能不准 |
| L3 | 与 parser 中 `chordRegex.ts` 重复定义 | 中 | 应统一使用 parser 的配置 |

---

## 6. 重构要点

1. **确保预览与打印一致**：预览组件应严格按 layoutEngine 计算结果渲染
2. **字体加载等待**：测量前确保字体已加载
3. **统一和弦正则**：移除 `layout/chordRegex.ts`，统一使用 parser 配置

---

## 7. 与渲染组件的关系

```
ChordScoreSheet
    └── UgScore (组件)
        └── UgPageContainer
            └── UgLine (逐行渲染)
                └── ChordLineView (最终渲染)
```

布局引擎负责计算"应该怎么排"，渲染组件负责"怎么画出来"。
