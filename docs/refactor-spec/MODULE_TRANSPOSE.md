# 转调模块规范

> 路径：`lib/transpose/`

---

## 1. 模块职责

将歌曲中的所有和弦按指定半音数进行转调，支持复杂和弦（如 F#m7b5、C/E），保持歌词不变。

---

## 2. 文件清单

| 文件 | 职责 |
|------|------|
| `transposeSong.ts` | 歌曲级转调入口 |
| `transposeChord.ts` | 单个和弦转调 |
| `normalizeChordRoot.ts` | 根音规范化（处理 #/b 表示法） |
| `transposePcStable.ts` | 音级稳定转调（保持 #/b 一致性） |

---

## 3. 转调流程

```
song.transposeOffset = 0 (原调)
    │
    ▼ 用户点击 +1 半音
    │
    ▼ applyTranspose(songId, 1)
    │   1. 读取当前 song.transposeOffset
    │   2. 先转回原调：transposeSong(song, -offset)
    │   3. 再转目标调：transposeSong(song, offset + delta)
    │   4. upsert 结果
    ▼
song.transposeOffset = 1
song.sections[].lines[].chords[] 已更新
song.rawText 已重新生成（空格对齐）
```

---

## 4. 核心算法

### 4.1 transposeSong

```typescript
export function transposeSong(song: Song, delta: number): Song {
  if (delta === 0) return { ...song, transposeOffset: 0 };
  
  // 1. 更新 key 元数据
  const newKey = song.key ? transposeKey(song.key, delta) : song.key;
  
  // 2. 转调所有和弦
  const newSections = song.sections.map(section => ({
    ...section,
    lines: section.lines.map(line => ({
      ...line,
      chords: line.chords.map(cp => ({
        ...cp,
        chord: transposeChord(cp.chord, delta)
      }))
    }))
  }));
  
  // 3. 重新生成 rawText
  const newRaw = serializeSongToRaw({ ...song, sections: newSections });
  
  return {
    ...song,
    sections: newSections,
    rawText: newRaw,
    key: newKey,
    transposeOffset: song.transposeOffset + delta
  };
}
```

### 4.2 transposeChord

```typescript
export function transposeChord(chord: string, delta: number): string {
  // 解析和弦结构
  const match = chord.match(/^([A-G][#b]?)(.*)$/);
  if (!match) return chord;
  
  const [, root, suffix] = match;
  
  // 转调根音
  const newRoot = transposeNote(root, delta);
  
  // 处理 bass note (C/E → 转调后可能变成 D/F#)
  const bassMatch = suffix.match(/\/([A-G][#b]?)$/);
  let newSuffix = suffix;
  if (bassMatch) {
    const newBass = transposeNote(bassMatch[1], delta);
    newSuffix = suffix.replace(/\/[A-G][#b]?$/, `/${newBass}`);
  }
  
  return newRoot + newSuffix;
}
```

### 4.3 音级稳定转调

**问题**：C 转 +1 半音，应该是 C# 还是 Db？

**方案**：根据上下文选择，保持一致性：
- 如果原调用 #，转调后也用 #
- 如果原调用 b，转调后也用 b

---

## 5. 已知问题

| # | 问题 | 严重度 | 说明 |
|---|------|--------|------|
| T1 | serializeSongToRaw round-trip 失败 | 高 | 转调后 rawText 格式可能与原格式不一致 |
| T2 | 无调性歌曲转调 | 低 | key 为空时无法确定新调号 |
| T3 | 非标准和弦名 | 低 | 不符合 [A-G][#b]?... 格式的和弦保持原样 |

---

## 6. 重构要点

1. **修复 serializeSongToRaw**：确保转调后 round-trip 正确
2. **添加单元测试**：覆盖复杂和弦转调场景
3. **可选：集成 tonal.js**：利用成熟库处理边缘情况

---

## 7. 测试用例

```typescript
// 基本转调
transposeChord("C", 1)  // → "C#" 或 "Db" (取决于偏好)
transposeChord("Am", 2) // → "Bm"
transposeChord("F", -1) // → "E"

// 复杂和弦
transposeChord("F#m7b5", 1) // → "Gm7b5"
transposeChord("Cmaj7", 2)  // → "Dmaj7"

// Bass note
transposeChord("C/E", 2)  // → "D/F#"
transposeChord("Am/G", 1) // → "Bbm/G#" (bass 也转调)

// 边界
transposeChord("N.C.", 1)  // → "N.C." (不处理)
transposeChord("", 1)      // → "" (空字符串)
```
