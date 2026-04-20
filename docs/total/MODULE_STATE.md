# 状态管理模块规范

> 路径：`store/useStudioStore.ts` | 依赖：`lib/types.ts`, `lib/parser/`, `lib/storage/`

---

## 1. 模块职责

使用 Zustand 管理全应用状态，作为唯一数据源。负责歌曲 CRUD、播放列表管理、排序筛选、自动持久化。

---

## 2. 状态结构

```typescript
type StudioState = {
  // 数据
  loaded: boolean;              // 初始化完成标记
  songs: Song[];                // 歌曲列表
  playlists: Playlist[];        // 播放列表（文件夹）
  
  // 列表视图控制
  sortKey: SortKey;             // 'title' | 'artist' | 'updatedAt' | 'createdAt'
  sortDir: SortDir;             // 'asc' | 'desc'
  listPreset: ListPreset;       // 'modified' | 'created' | 'favorites' | 'date' | 'artist'
  search: string;               // 搜索词
  selectedPlaylistId: string | "all";
  browseMode: BrowseMode;       // 'library' | 'favorites'
  
  // UI 状态
  importOpen: boolean;
  importDraft: string;
  settingsOpen: boolean;
  editingSongId: string | null;
  persistUi: StudioPersistUi;   // 保存状态提示
};

type Song = {
  id: string;
  title: string;
  artist: string;
  key?: string;
  capo?: number;
  speed?: string;
  transposeMeta?: string;
  rawText: string;              // 原始文本（与 sections 双源存储）
  sections: Section[];          // 解析后段落
  style: StyleConfig;           // 样式配置
  transposeOffset: number;      // 当前移调偏移
  createdAt: number;
  updatedAt: number;
  favorite?: boolean;
};

type Playlist = {
  id: string;
  name: string;
  songIds: string[];
};
```

---

## 3. Actions 清单

| Action | 职责 | 说明 |
|--------|------|------|
| `hydrate(data)` | 初始化数据 | 从持久化层加载数据 |
| `upsertSong(song)` | 新增/更新歌曲 | 自动设置 updatedAt |
| `deleteSong(id)` | 删除歌曲 | 同步从播放列表移除 |
| `duplicateSong(id)` | 复制歌曲 | 深拷贝 + 新 ID |
| `renameSong(id, title)` | 重命名歌曲 | - |
| `toggleFavorite(id)` | 切换收藏 | - |
| `applyTranspose(id, delta)` | 移调 | 调用 transposeSong 后 upsert |
| `addPlaylist(name)` | 新建播放列表 | - |
| `renamePlaylist(id, name)` | 重命名播放列表 | - |
| `deletePlaylist(id)` | 删除播放列表 | 不删除歌曲 |
| `toggleSongInPlaylist(plId, songId)` | 歌曲加入/移出播放列表 | - |
| `setSort(key)` | 设置排序键 | 切换时反转方向 |
| `setListPreset(preset)` | 设置筛选预设 | 同时设置 sortKey + sortDir |
| `setSearch(q)` | 设置搜索词 | - |
| `setSelectedPlaylist(id)` | 选择播放列表 | - |
| `setBrowseMode(mode)` | 设置浏览模式 | - |
| `openEditor(songId)` | 打开编辑器 | - |
| `closeEditor()` | 关闭编辑器 | - |
| `replaceAll(data)` | 替换全部数据 | 用于导入恢复 |

---

## 4. 核心问题

### 4.1 双源存储矛盾

**问题**：`Song` 同时持有 `rawText` 和 `sections`，两者需保持一致。

**当前处理**：
- 编辑器修改 `rawText` → 重新解析 → 更新 `sections`
- 拖拽排序修改 `sections` 和 `rawText` → 两者同步更新
- 潜在风险：如果更新顺序不当，会导致不一致

**建议方案**：
1. **方案 A**：`sections` 由派生计算（getter），不存储
2. **方案 B**：存储单一可信源 `rawText`，`sections` 懒解析缓存
3. **方案 C**：强化同步机制，每次更新同时修改两者

### 4.2 selectFilteredSongs 性能

**问题**：每次调用都重新过滤和排序，无缓存。

**影响**：SongTable 和 Sidebar 调用时，任何状态变化都触发重新计算。

**建议**：
- 组件层面用 `useMemo` 缓存结果
- 或改为 Zustand selector

### 4.3 persistFromStore 竞态

**问题**：自动保存无防重复机制，可能同时触发多次写入。

**建议**：加 debounce 或锁机制。

---

## 5. 重构要点

### 5.1 必做

1. **消除双源矛盾**：采用方案 B（rawText 为单一源，sections 懒解析）
2. **防重复保存**：`persistFromStore` 加 debounce 或 in-flight 标记
3. **修复 setListPreset 硬编码**：改为表驱动

### 5.2 应做

4. **优化 selectFilteredSongs**：返回稳定引用或改用 selector
5. **统一 duplicateSong 克隆方式**：与 SectionDnDList 一致使用 `try structuredClone`

### 5.3 可做

6. **拆分 store**：将 `editingSongId`、`importDraft` 等 UI 状态与数据状态分离
7. **添加 schema version**：Song 增加 `_version` 字段，便于迁移

---

## 6. 数据流

```
用户编辑 rawText
    │
    ▼ SongEditorShell.setDraftRaw
    │   debounced parseSongChordly → upsertSong
    ▼
useStudioStore.songs[i].rawText 更新
    │
    ▼ Zustand subscription (ChordStudioApp)
    │   persistFromStore → saveDb
    ▼
持久化到 IndexedDB + /api/db
```

---

## 7. 持久化层

### 7.1 客户端存储

- **IndexedDB**（idb-keyval）：主要存储
- **fallback**：如果 IndexedDB 不可用，降级到内存

### 7.2 服务端存储

- **SQLite**（Prisma）：持久化曲库
- **API**：`/api/db` GET/POST

### 7.3 同步策略

- 客户端优先写入 IndexedDB
- 异步同步到服务端
- 加载时优先从服务端获取，失败则读 IndexedDB
