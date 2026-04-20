# 红线限制与禁区

> 任何触碰以下限制的改动，必须经过团队评审 + 全量回归测试

---

## 1. 数据完整性红线

### 1.1 双源同步约束

**红线**：任何时候 `song.rawText` 与 `song.sections` 必须表示同一内容

**禁止**：
- 只修改 `rawText` 不更新 `sections`
- 只修改 `sections` 不更新 `rawText`
- 两者更新顺序颠倒导致中间状态不一致

**验证**：
```typescript
// 每次修改后验证
const parsed = parseSongChordly(song.rawText);
assert(parsed.sections.length === song.sections.length);
assert(parsed.sections.map(s => s.label).join() === song.sections.map(s => s.label).join());
```

### 1.2 ID 唯一性约束

**红线**：所有 `Song.id`、`Section.id`、`Playlist.id` 必须全局唯一

**禁止**：
- 复制歌曲/段落时保持原 ID
- 手动指定固定 ID

**验证**：导入数据时检查 ID 重复

### 1.3 转调一致性

**红线**：
- `song.transposeOffset` 必须等于所有和弦实际偏移量之和
- 转调操作必须同时更新：sections、rawText、key、transposeOffset

**禁止**：
- 只修改和弦名，不更新 transposeOffset
- 只修改 transposeOffset，不重新生成和弦

---

## 2. 渲染一致性红线

### 2.1 和弦不混入歌词

**红线**：歌词文本中永远不包含和弦名

**禁止**：
- 将和弦 `<span>` 插入歌词字符串内部
- 使用 inline chord 语法解析（如 `[G]Hello`）

**验证**：
```typescript
// 从预览复制歌词，检查不含和弦名
const lyrics = Array.from(document.querySelectorAll('.cs-lyric-row'))
  .map(el => el.textContent)
  .join('');
assert(!lyrics.includes('Am') && !lyrics.includes('G'));
```

### 2.2 预览与打印一致

**红线**：编辑页预览与打印预览页必须视觉一致

**禁止**：
- 编辑预览使用不同渲染引擎
- 打印页添加额外样式或间距

**验证**：
- 同一 song 在编辑预览和打印页截图对比
- 页数必须相等

### 2.3 分栏不溢出

**红线**：`columnCount > 1` 时，任何元素不得超出栏边界

**禁止**：
- 栏容器缺少 `min-width: 0`
- 使用 `overflow: hidden` 强制裁切
- 和弦 token 宽度超出歌词 token 宽度且无处理

**验证**：
```typescript
// 检查栏容器 scrollWidth <= clientWidth + 1px
const columns = document.querySelectorAll('.cs-column');
for (const col of columns) {
  assert(col.scrollWidth <= col.clientWidth + 1);
}
```

### 2.4 UG 配对行对位宽度模型一致

**红线**：UG paired-lines（和弦行在上、歌词行在下）中，参与对位的和弦行与歌词行必须共享同一宽度模型。

**禁止**：
- 在 UG 预览/打印链路把 `lyricFontFamily` 与 `chordFontFamily` 分离为不同字宽体系（例如比例字体 vs 等宽字体）而不做对位契约说明
- 仅改渲染字体，不同步更新测量契约与回归矩阵

**验证**：
- 密集和弦样本（每 1-2 字一个和弦）在编辑预览与打印预览横向锚点一致
- 调整和弦颜色后仅颜色变化，锚点不漂移
- 若触碰 `components/chord-studio/ug-print/UgScore.tsx`、`lib/layout/*`，必须附 R/T 回归证据

---

## 3. 解析一致性红线

### 3.1 统一和弦识别

**红线**：所有和弦判断必须使用同一套正则系统

**禁止**：
- 在不同文件中定义独立的和弦正则
- 使用与 `chordRecognitionConfig` 不一致的硬编码阈值

**验证**：
- 所有 `isChordLike` 判断都来自 `chordRecognitionConfig.ts`
- 无文件导入其他正则

### 3.2 元数据格式一致

**红线**：输入/输出元数据格式必须一致

**禁止**：
- 解析器接受 `Title: xxx`，序列化输出 `xxx`（无前缀）
- 序列化缺失 key/capo/speed

**验证**：
- 任意 song round-trip：rawText → parse → serialize → 应与原 rawText 格式一致（允许空格差异）

---

## 4. UI 交互红线

### 4.1 拖拽同步

**红线**：段落拖拽必须同时更新：
1. `song.sections` 顺序
2. `rawText` 中对应块顺序
3. 视觉预览顺序

**禁止**：
- 只更新 sections，不更新 rawText
- 只更新 rawText，不通知父组件

### 4.2 自动保存不丢失

**红线**：用户任何操作都不应导致数据丢失

**禁止**：
- 未 debounced 状态下直接覆盖
- 并发保存导致后写覆盖先写
- 关闭编辑器时未保存草稿

---

## 5. 性能红线

### 5.1 解析延迟

**红线**：编辑 → 预览延迟 ≤ 500ms

**禁止**：
- 每次按键触发完整解析
- 未 debounce 的实时解析

### 5.2 搜索响应

**红线**：搜索筛选响应 ≤ 200ms

**禁止**：
- 每次 search 变化触发全量过滤
- 未缓存 selectFilteredSongs 结果

---

## 6. 禁止的代码模式

### 6.1 禁止的 CSS 模式

```css
/* 禁止：在 chord 抬升祖先链使用 overflow:hidden */
.chord-wrapper {
  overflow: hidden; /* ❌ 会切掉抬升的和弦 */
}

/* 禁止：非等宽字体 */
.lyric-text {
  font-family: 'Arial'; /* ❌ 破坏空格对齐 */
}

/* 禁止：强制不换行 */
.cs-line {
  white-space: nowrap; /* ❌ 窄容器溢出 */
}
```

### 6.2 禁止的 JS 模式

```typescript
// 禁止：直接修改 store 状态（绕过 action）
song.title = 'new title'; // ❌

// 禁止：不安全类型断言
const data = response as Song[]; // ❌ 应先验证

// 禁止：window.prompt 在生产环境
const input = window.prompt('请输入'); // ❌ 应用模态框

// 禁止：生产代码中的 debug 输出
console.log('debug', data); // ❌ 应移除
fetch('http://127.0.0.1:...', { ... }); // ❌ 应移除
```

---

## 7. 回归测试矩阵

任何改动必须通过以下测试：

### 7.1 解析测试（PA 系列）

| ID | 测试用例 | 输入 | 预期 |
|----|----------|------|------|
| PA1 | 标准配对 | 和弦行 + 歌词行 | ChordLyricsPair 分离 |
| PA2 | 纯和弦行 | `|Am G|C|` | lyrics 为空 |
| PA3 | 纯歌词行 | 无前导和弦 | chords 为空数组 |
| PA4 | 空行跳过 | 空行 | 不产出 ChordLyricsPair |
| PA5 | Section 后和弦行 | `[Verse]` + 和弦行 | Tag + CMdAe |

### 7.2 渲染测试（R 系列）

| ID | 测试用例 | 验证 |
|----|----------|------|
| R1 | LongChordName | F#m7b5/G# 不溢出 |
| R2 | DenseChords | 每 1-2 字一个和弦，换行对齐不变 |
| R3 | PureChordLine | lyric-row 保留行高 |
| R4 | NarrowColumns | 双栏不溢出 |
| R5 | 复制歌词纯净 | 不含和弦名 |
| R6 | FontModelParity | UG 配对行歌词/和弦对位不漂移（预览=打印预览） |

### 7.3 打印测试（T 系列）

| ID | 测试用例 | 验证 |
|----|----------|------|
| T1 | 单栏 A4 | 分页正确，无削头 |
| T2 | 双栏 A4 | 末页紧凑，无空白尾页 |
| T3 | 栏数切换 | 1→2→3→1 布局稳定 |
| T4 | 页数一致性 | 预览页数 = 打印页数 |

### 7.4 转调测试（TR 系列）

| ID | 测试用例 | 验证 |
|----|----------|------|
| TR1 | 标准转调 | +2 半音，所有和弦正确 |
| TR2 | 含 bass note | C/E → D/F# |
| TR3 | 复杂和弦 | F#m7b5 suffix 保持 |
| TR4 | 导出文本 | ChordsOverWordsFormatter 输出对齐 |
| TR5 | 歌词纯净 | 转调前后歌词不变 |

### 7.5 拖拽测试（D 系列）

| ID | 测试用例 | 验证 |
|----|----------|------|
| D1 | 单次拖拽 | sections 与 rawText 同步 |
| D2 | 连续拖拽 10 次 | 无多余空行 |
| D3 | 段落复制 | 新段落 ID 唯一 |
| D4 | 段落删除 | 剩余段落正确 |

---

## 8. 代码审查清单

每次 PR 必须回答以下问题：

1. ✅ 是否修改了和弦识别逻辑？→ 已验证 PA1-PA5 测试
2. ✅ 是否修改了渲染样式？→ 已验证 R1-R5 测试
3. ✅ 是否修改了打印相关？→ 已验证 T1-T4 测试
4. ✅ 是否修改了转调逻辑？→ 已验证 TR1-TR5 测试
5. ✅ 是否修改了拖拽相关？→ 已验证 D1-D4 测试
6. ✅ 是否触碰了本文档的红线？→ 已获得团队评审批准

**全部 ✅ 才可合并**

---

## 9. 事故驱动合并门禁（与本文档的关系）

本文档定义**数据/渲染/解析/UI/性能**红线与 **PA/R/T/TR/D** 矩阵。  
仓库根目录 **`.cursorrules/REAL_REDLINE_GATE.md`** 在以上基础上，全量合并了：

- `02_PITFALLS_PATCH_HISTORY_AND_ROOT_CAUSE.md` 中的**五大域**（抓取验证、解析协议、布局测量、多栏断行、打印 PDF）与 **PR 必答六问**（含回滚与监控）；
- `03` / `04` **布局契约**（token/row、禁止 legacy 堆叠）；
- `05_REFLECTION_AND_PROCESS_CHANGES.md` 中的**流程纪律**（禁止绝对化表述、先门禁再改行为、变更粒度）；
- 与 **`.cursor/rules`** 冲突时的**优先级说明**（以事故教训与合并门禁为准）。

**建议**：涉及布局、导出、抓取、解析管道时，除满足本文档 §1–§8 外，同时对照 `.cursorrules/REAL_REDLINE_GATE.md` 完成自检。