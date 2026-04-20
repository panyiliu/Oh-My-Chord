# 渲染组件模块规范

> 路径：`components/chord-studio/` | 依赖：`lib/`, `store/`

---

## 1. 组件树

```
ChordStudioApp (根组件)
├── Sidebar (左侧导航栏)
│   ├── 主题切换
│   ├── 浏览模式切换 (library/favorites)
│   └── 播放列表管理
├── SongTable (曲库列表)
│   ├── 搜索框
│   ├── 筛选预设 chips
│   └── 歌曲表格 (每行：收藏、标题、时间、文件夹、菜单)
├── SongEditorShell (编辑器主界面) ★最大组件
│   ├── header (工具栏：保存、解析、打印、抓取、移调)
│   ├── raw textarea (原始文本编辑)
│   ├── ChordScoreSheet (预览区)
│   │   └── UgScore (UG 风格渲染)
│   │       └── UgLine (逐行)
│   │           └── ChordLineView (最终渲染)
│   ├── SectionDnDList (段落拖拽排序)
│   └── StylePanel (样式控制)
├── ImportModal (导入模态框)
└── SettingsModal (设置模态框)
```

---

## 2. 核心组件详解

### 2.1 ChordStudioApp

**职责**：
- 初始化数据加载
- 自动保存订阅
- 路由切换（曲库 vs 编辑器）

**问题**：
- 无 Error Boundary
- 错误时静默 fallback 到空曲库

### 2.2 SongEditorShell (714 行)

**职责过多**：
- 文本编辑
- 实时预览同步
- 拖拽排序协调
- URL 抓取（含轮询）
- 打印控制
- 移调控制
- 样式控制
- 键盘快捷键

**问题**：
- 17 个 useState，6 个 useRef
- `fetchFromUrl` 函数长达 160 行
- `extractFetchedText` 使用不安全类型断言
- scroll sync 使用 ratio 近似，精度有限

**建议拆分**：
- `useFetchFromUrl(songId)` hook
- `useScrollSync(rawRef, previewRef)` hook
- `PrintControls` 组件
- `TransposeControls` 组件

### 2.3 SectionDnDList

**职责**：
- 段落拖拽排序
- 段落操作菜单（复制、删除、增减空行）

**问题**：
- 与父组件 `SongEditorShell` 双向绑定 `draftRaw`
- `rawBlockIndexForSyncedSection` 可能返回 null，操作静默失败
- 使用 `window.prompt` 添加新段落
- `menuTriggerRefs` 在 render 中写入（副作用）

**建议**：
- 统一错误反馈机制
- 替换 `window.prompt` 为内联输入组件

### 2.4 ChordScoreSheet / UgScore

**职责**：渲染预览和打印视图

**实现**：
- 调用 `recognizeUnits(rawText)` 解析
- 渲染为 UG 风格排版

**问题**：
- `song` prop 完全未使用（`void _song`）
- 每次渲染重新解析

### 2.5 ChordLineView

**职责**：渲染单行和弦+歌词

**实现**：
- 两行独立渲染（chord row + lyric row）
- CSS `position: relative; top: -Xem` 抬升和弦
- flex-wrap 自然换行

**问题**：
- `emBased` 双路径增加复杂度
- `defaultStyleConfig()` 每次调用创建新对象

### 2.6 StylePanel

**职责**：样式控制面板

**问题**：
- `update()` 使用 stale closure，快速连续操作可能丢失更新
- 无 debounce，slider 拖动时频繁触发 upsert

### 2.7 SongTable

**职责**：曲库列表展示

**问题**：
- `window.prompt` / `window.confirm` 阻塞式 UI
- context menu 无 click-outside 关闭
- folder picker 无溢出检测

### 2.8 ImportModal / SettingsModal

**问题**：
- `ImportModal` 无 parse error 提示
- `SettingsModal` 导入时不确认，直接覆盖全部数据

---

## 3. 渲染管线

```
rawText (string)
    │
    ▼ recognizeUnits()
UgUnit[]
    │
    ▼ UgScore (组件)
    │   按 StyleConfig 计算布局
    │   分栏/分页
    ▼
UgLine[] (每行)
    │
    ▼ ChordLineView
    │   lyricLineToFlowTokens() → FlowToken[]
    │   每个 token 渲染为 <span>
    │   chord token 用 CSS 抬升
    ▼
HTML (DOM)
```

---

## 4. 已知问题清单

| # | 组件 | 问题 | 严重度 |
|---|------|------|--------|
| R1 | SongEditorShell | 714 行，职责过重 | 高 |
| R2 | SectionDnDList | 操作失败静默无反馈 | 高 |
| R3 | 多处 | `window.prompt` 阻塞式 UI | 中 |
| R4 | SongTable | context menu 无 click-outside | 中 |
| R5 | StylePanel | stale closure 导致快速更新丢失 | 中 |
| R6 | SettingsModal | 导入不确认，数据覆盖风险 | 高 |
| R7 | 多处 | `defaultStyleConfig()` 每次创建新对象 | 低 |
| R8 | ChordScoreSheet | 未使用的 `song` prop | 低 |

---

## 5. 重构要点

### 5.1 必做

1. **拆分 SongEditorShell**：
   - 提取 `useFetchFromUrl` hook
   - 提取 `useScrollSync` hook
   - 提取 `PrintControls` 组件
   - 提取 `TransposeControls` 组件

2. **修复 SectionDnDList 静默失败**：操作失败时显示 toast 或 alert

3. **SettingsModal 导入确认**：添加确认对话框

### 5.2 应做

4. **替换 `window.prompt`**：使用内联输入组件或模态框
5. **SongTable context menu 添加 click-outside**
6. **StylePanel `update()` 使用函数式更新**

### 5.3 可做

7. **统一 toast 通知系统**：替代分散的 flash message
8. **添加 Error Boundary**
9. **提取 `DEFAULT_STYLE = defaultStyleConfig()` 为模块常量**

---

## 6. 样式系统

### 6.1 CSS 变量

```css
:root {
  --paper: #faf6f0;
  --ink: #1a1a1a;
  --muted: #737373;
  --accent: #b45309;
  --accent-dim: #92400e;
  --hair: #e5e5e5;
  --surface: #f5f5f5;
  --font-mono: 'Consolas', 'Monaco', 'Courier New', monospace;
}
```

### 6.2 Tailwind 使用

- 大量使用 Tailwind utility classes
- 自定义 `@layer utilities` 扩展
- `print:` variant 控制打印态样式

### 6.3 打印样式

```css
@media print {
  .chord-studio-no-print { display: none; }
  .cs-print-toolbar { display: none; }
  body { background: white; }
}
```
