# 已知问题与重构计划

> 日期：2026-04-15 | 状态：Draft | 基于完整代码审查

---

## 1. 紧急问题（P0 - 必须立即修复）

### 1.1 生产代码残留 debug HTTP 请求

**位置**：`lib/parser/recognizeUnits.ts:159-184`

**问题**：
```typescript
if (chordOnlyDebugCount < 3) {
  chordOnlyDebugCount += 1;
  fetch("http://127.0.0.1:7266/ingest/4b43edc9-713a-46df-81c6-6b62110545d4", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer d994c"
    },
    body: JSON.stringify({ /* ... */ })
  }).catch(() => {});
}
```

**影响**：
- 每次遇到 chordOnly 行时向 localhost 发 HTTP 请求（最多 3 次）
- 包含硬编码 session ID
- 在生产环境会失败，造成不必要的网络请求和错误日志

**修复方案**：删除整个 debug 代码块

---

## 2. 高优先级问题（P1 - 本轮重构必做）

### 2.1 三套和弦正则互不一致

**位置**：
1. `lib/parser/chordRecognitionConfig.ts` - 可配置正则
2. `lib/parser/recognizeUnits.ts:5-7` - 硬编码正则
3. `lib/layout/chordRegex.ts` - 第三套正则

**问题**：同一文本在不同入口可能得到不同解析结果

**修复方案**：
- 删除 `lib/layout/chordRegex.ts`
- 删除 `recognizeUnits.ts` 中的硬编码正则
- 所有位置统一调用 `chordRecognitionConfig.ts` 的 `isChordToken()` 和 `looksLikeChordLine()`

### 2.2 硬编码阈值与可配置阈值不一致

**位置**：`lib/parser/recognizeUnits.ts:127`

**问题**：行分类使用硬编码 `0.75`，而配置默认值为 `0.6`

**修复方案**：
```typescript
// 改为
import { getChordRecognitionRuntime } from './chordRecognitionConfig';

const rt = getChordRecognitionRuntime();
return covered / Math.max(1, nonSpace.length) > rt.chordLineRatio;
```

### 2.3 序列化 round-trip 失败

**位置**：`lib/serializeSongToRaw.ts`

**问题**：
- 输出格式与解析器输入不匹配
- 缺少 `Title:` / `Artist:` 前缀
- 缺少 `key` / `capo` / `speed` 等元数据

**修复方案**：重写 `serializeSongToRaw`，输出完整格式：
```typescript
const lines: string[] = [];
if (song.title) lines.push(`Title: ${song.title}`);
if (song.artist) lines.push(`Artist: ${song.artist}`);
if (song.key) lines.push(`Key: ${song.key}`);
if (song.capo !== undefined) lines.push(`Capo: ${song.capo}`);
if (song.speed) lines.push(`Speed: ${song.speed}`);
lines.push("");
// ... 继续段落
```

### 2.4 双源存储矛盾（rawText 与 sections）

**位置**：`store/useStudioStore.ts`，`Song` 类型定义

**问题**：`Song` 同时持有 `rawText` 和 `sections`，需手动保持一致

**修复方案**：
- **推荐方案 B**：`rawText` 为单一可信源，`sections` 由派生计算
- 添加 `getSongSections(song)` 函数，懒解析 + 缓存
- 所有消费端改为调用 `getSongSections(song)` 而非 `song.sections`

### 2.5 SongEditorShell 职责过重

**位置**：`components/chord-studio/SongEditorShell.tsx`（714 行）

**问题**：17 个 useState，6 个 useRef，职责过多

**修复方案**：拆分
```
SongEditorShell
├── EditorHeader (工具栏)
├── RawTextArea (编辑区)
├── PreviewPane (预览区)
│   └── ChordScoreSheet
├── useFetchFromUrl(songId) - hook
├── useScrollSync(rawRef, previewRef) - hook
├── PrintControls - 组件
└── TransposeControls - 组件
```

### 2.6 SectionDnDList 操作静默失败

**位置**：`components/chord-studio/SectionDnDList.tsx`

**问题**：`rawBlockIndexForSyncedSection` 返回 null 时操作静默跳过

**修复方案**：
- 添加 toast 提示机制
- 失败时显示"操作失败，段落数据不同步"

### 2.7 SettingsModal 导入不确认

**位置**：`components/chord-studio/SettingsModal.tsx`

**问题**：导入备份直接覆盖，无确认

**修复方案**：
```typescript
async function importJson(file: File) {
  const confirmed = confirm("导入将覆盖现有所有数据，是否继续？");
  if (!confirmed) return;
  // ... 继续导入
}
```

---

## 3. 中优先级问题（P2 - 应做）

### 3.1 使用 window.prompt / window.confirm

**位置**：多处

**问题**：阻塞式 UI，不符合 SPA 设计

**修复方案**：统一使用内联输入组件或模态框

### 3.2 StylePanel stale closure

**位置**：`components/chord-studio/StylePanel.tsx:88-94`

**问题**：`update()` 使用当前渲染的 `st`，快速连续操作可能丢失更新

**修复方案**：
```typescript
const update = useCallback((patch: Partial<StyleConfig>) => {
  // 使用函数式更新
  upsert(prevSong => ({
    ...prevSong,
    style: { ...prevSong.style, ...patch }
  }));
}, [upsert]);
```

### 3.3 SongTable context menu 无 click-outside

**位置**：`components/chord-studio/SongTable.tsx`

**问题**：只有 `pickerSongId` 有 click-outside，`menuSongId` 和 `folderMenuId` 没有

**修复方案**：统一添加 click-outside 处理

### 3.4 selectFilteredSongs 无缓存

**位置**：`store/useStudioStore.ts:303-341`

**问题**：每次调用都重新过滤排序

**修复方案**：
- 消费端用 `useMemo` 缓存
- 或改为 Zustand selector

### 3.5 persistFromStore 无防重复

**位置**：`store/useStudioStore.ts:343-358`

**问题**：可能并发多次写入

**修复方案**：
```typescript
let persistInProgress = false;

export async function persistFromStore(): Promise<void> {
  if (persistInProgress) return;
  persistInProgress = true;
  try {
    // ... 保存逻辑
  } finally {
    persistInProgress = false;
  }
}
```

---

## 4. 低优先级问题（P3 - 可做）

### 4.1 defaultStyleConfig() 每次创建新对象

**位置**：多处

**修复方案**：
```typescript
// lib/types.ts
export const DEFAULT_STYLE_CONFIG: StyleConfig = {
  lyricFontSize: 14,
  chordFontSize: 12,
  // ...
};

// 消费端
import { DEFAULT_STYLE_CONFIG } from '@/lib/types';
const style = { ...DEFAULT_STYLE_CONFIG, ...song.style };
```

### 4.2 chordToken.ts 纯重导出

**位置**：`lib/parser/chordToken.ts`

**修复方案**：废弃此文件，所有导入改为直接从 `chordRecognitionConfig.ts` 导入

### 4.3 无 schema version

**位置**：`Song` 类型

**修复方案**：添加 `_version: 1` 字段

### 4.4 无 Error Boundary

**位置**：`ChordStudioApp`

**修复方案**：添加 Error Boundary 组件

---

## 5. 用户报告问题

### 5.1 段落拖拽多次后多出空行

**根因**：`rawSectionBlocks.ts` 的 gap tracking 不精确

**修复方案**：
1. 检查 `splitRawWithSectionGapBeforeMap` 逻辑
2. 添加测试用例：连续拖拽 10 次后检查空行数量

### 5.2 删除段落菜单的增减空行功能

**需求**：用户要求删除此功能

**修复方案**：
- 从 `SortableSectionItem` 菜单中移除"段前加空行"/"段前减空行"按钮
- 删除 `addBlankLineBeforeSection` / `removeBlankLineBeforeSection` 相关代码

---

## 6. 重构计划（分阶段）

### Phase 1: 紧急修复（1-2 天）

- [ ] 删除 debug HTTP 请求代码
- [ ] 统一三套和弦正则
- [ ] 修复序列化 round-trip
- [ ] 添加导入确认对话框

### Phase 2: 核心重构（3-5 天）

- [ ] 解决双源存储矛盾
- [ ] 拆分 SongEditorShell
- [ ] 修复 SectionDnDList 静默失败
- [ ] 添加核心路径单元测试

### Phase 3: 质量提升（3-5 天）

- [ ] 替换 window.prompt
- [ ] 修复 StylePanel stale closure
- [ ] 添加 SongTable click-outside
- [ ] 优化 selectFilteredSongs

### Phase 4: 清理优化（2-3 天）

- [ ] 提取 DEFAULT_STYLE_CONFIG
- [ ] 废弃 chordToken.ts
- [ ] 添加 schema version
- [ ] 添加 Error Boundary
- [ ] 删除增减空行功能

---

## 7. 测试矩阵

每次重构后需验证：

| # | 测试项 | 验证方法 |
|---|--------|----------|
| 1 | 基本解析 | 粘贴 UG 格式文本 → 预览正确 |
| 2 | 拖拽排序 | 拖拽段落 → rawText 同步更新 |
| 3 | 转调 | 点击 +/- → 和弦变化，歌词不变 |
| 4 | 打印预览 | 打开打印页 → 与编辑预览一致 |
| 5 | 导入导出 | 导出 → 导入 → 数据完整 |
| 6 | 持久化 | 编辑 → 刷新页面 → 数据保留 |
| 7 | 转调 round-trip | 转调后 → 解析 → 转调值正确 |
| 8 | 连续拖拽 | 拖拽 10 次 → 检查空行数量 |

---

## 8. 与合并门禁的关系

本文档为**已知缺陷与重构计划**清单；**事故驱动的不可突破红线**（含双源同步、抓取状态机、多栏三角、PDF 因果链、PR 六问等）见仓库根目录 **`.cursorrules/REAL_REDLINE_GATE.md`**。  
修复本文档所列 P0/P1 项时，须同时满足该合并门禁与 `RED_LINES.md`。
