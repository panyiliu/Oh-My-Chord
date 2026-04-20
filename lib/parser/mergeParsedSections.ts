import { newId } from "@/lib/id";
import type { Section } from "@/lib/types";

/**
 * 按当前 `current` 的顺序与 `id` 合并解析结果：同 label 则更新 `lines`，否则保留原 `lines`；
 * `parsed` 中多出的 label 按解析顺序追加为新段落。
 */
export function mergeSectionsPreserveOrder(
  current: Section[],
  parsed: Section[],
): Section[] {
  const queue = [...parsed];
  const out: Section[] = [];
  for (const sec of current) {
    const idx = queue.findIndex(
      (p) => p.label.trim() === sec.label.trim(),
    );
    if (idx >= 0) {
      const [hit] = queue.splice(idx, 1);
      out.push({ ...sec, lines: hit.lines });
    } else {
      out.push({ ...sec });
    }
  }
  for (const rem of queue) {
    out.push({
      id: newId(),
      label: rem.label,
      lines: rem.lines,
    });
  }
  return out;
}
