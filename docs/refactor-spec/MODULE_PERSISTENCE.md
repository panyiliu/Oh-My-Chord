# 持久化与存储模块规范

> 路径：`lib/storage/`, `app/api/db/`, `prisma/`

---

## 1. 模块职责

负责歌曲和播放列表数据的持久化存储，支持客户端 IndexedDB 和服务端 SQLite 双层存储，以及导入导出功能。

---

## 2. 存储架构

```
用户操作
    │
    ▼ Zustand store 更新
    │
    ├─→ 客户端存储 (优先)
    │   └── IndexedDB (idb-keyval)
    │       优点：快速、离线可用
    │
    └─→ 服务端存储 (同步)
        └── SQLite (Prisma ORM)
            优点：持久可靠、多设备同步潜力
```

### 2.1 加载策略

```
应用启动
    │
    ▼ loadDb() (lib/storage/chordDb.ts)
    │   优先调用 GET /api/db
    │   成功 → hydrate store
    │   失败 → fallback 到 IndexedDB
    ▼
store.loaded = true
```

### 2.2 保存策略

```
store 变化 (debounce 800ms)
    │
    ▼ persistFromStore() (store/useStudioStore.ts)
    │   setPersistUi({ status: "pending" })
    │   调用 saveDb() (lib/storage/chordDb.ts)
    │       写入 IndexedDB
    │       POST /api/db 同步到 SQLite
    │   setPersistUi({ status: "saved" })
    ▼
完成后 2.6s 自动清除提示
```

---

## 3. 文件清单

| 文件 | 职责 |
|------|------|
| `lib/storage/chordDb.ts` | 统一存储接口，封装 IndexedDB 和 API 调用 |
| `app/api/db/route.ts` | GET/POST 处理，Prisma 操作 |
| `prisma/schema.prisma` | 数据库模型定义 |
| `prisma/dev.db` | SQLite 数据库文件 |
| `prisma/migrations/` | 数据库迁移历史 |

---

## 4. 数据模型

### 4.1 Prisma Schema

```prisma
model SongRecord {
  id          String   @id
  title       String
  artist      String?
  key         String?
  capo        Int?
  speed       String?
  transposeMeta String?
  rawText     String
  style       String   // JSON
  transposeOffset Int   @default(0)
  createdAt   Float    // timestamp
  updatedAt   Float
  favorite    Boolean  @default(false)
}

model PlaylistRecord {
  id      String @id
  name    String
  songIds String // JSON array
}

model PersistSnapshot {
  id      String @id @default("singleton")
  data    String // JSON blob
}

model PlaylistSong {
  playlistId String
  songId     String
  @@id([playlistId, songId])
}
```

### 4.2 TypeScript 类型

```typescript
type PersistShape = {
  songs: Song[];
  playlists: Playlist[];
};

type Song = {
  id: string;
  title: string;
  artist: string;
  // ... 其他字段
};

type Playlist = {
  id: string;
  name: string;
  songIds: string[];
};
```

---

## 5. 已知问题

| # | 问题 | 严重度 | 说明 |
|---|------|--------|------|
| S1 | 保存无防重复机制 | 中 | 多次快速操作可能并发写入 |
| S2 | 加载失败静默降级 | 中 | 用户看不到错误提示 |
| S3 | 导入不确认覆盖 | 高 | SettingsModal 导入直接覆盖 |
| S4 | 无 schema version | 中 | 数据结构变化时无迁移机制 |

---

## 6. 导入导出

### 6.1 导出

```typescript
// SettingsModal
function exportJson() {
  const data = {
    version: 1,
    exportedAt: new Date().toISOString(),
    songs: songs,
    playlists: playlists,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `chordstudio-backup-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
```

### 6.2 导入

```typescript
// SettingsModal
async function importJson(file: File) {
  const text = await file.text();
  const data = JSON.parse(text);
  // ⚠️ 无验证直接替换
  replaceAll(data);
}
```

**问题**：
- 无 schema 验证
- 无确认对话框
- 无错误处理

---

## 7. 重构要点

### 7.1 必做

1. **添加导入确认对话框**：告知用户将覆盖现有数据
2. **添加 schema 验证**：验证导入 JSON 结构合法

### 7.2 应做

3. **防重复保存**：`persistFromStore` 加 in-flight 标记
4. **加载失败提示**：显示错误信息，提供重试按钮
5. **添加 schema version**：Song 增加 `_version` 字段

### 7.3 可做

6. **增量同步**：只同步变更的数据
7. **冲突解决**：多设备同步时的冲突处理

---

## 8. API 规范

### GET /api/db

**响应**：
```json
{
  "songs": [...],
  "playlists": [...]
}
```

### POST /api/db

**请求体**：
```json
{
  "songs": [...],
  "playlists": [...]
}
```

**响应**：
```json
{
  "ok": true
}
```
