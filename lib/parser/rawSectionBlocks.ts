import {
  parseRawDocument,
  serializeRawDocument,
  type RawDocument,
} from "@/lib/parser/rawDocumentModel";

const SECTION_LINE = /^\[([^\]]+)\]\s*$/;

/** 空的无标签块在 raw 中的占位；`trim()` 后仍非空，前言 flush 可稳定成块 */
export const EMPTY_UNTAGGED_BLOCK_BODY = "\u200b";

export type RawSectionBlock = {
  /** 段落标签；空字符串表示 raw 中第一个 `[标签]` 之前的正文 */
  label: string;
  /** 该段正文（不含 `[标签]` 行） */
  body: string;
};

function hasPreambleBlock(doc: RawDocument): boolean {
  return doc.preambleLines.length > 0 || doc.sections.length === 0;
}

function blockCountFromDoc(doc: RawDocument): number {
  return (hasPreambleBlock(doc) ? 1 : 0) + doc.sections.length;
}

function blockIndexToSectionIndex(doc: RawDocument, blockIndex: number): number | null {
  const hasPreamble = hasPreambleBlock(doc);
  const firstSectionBlock = hasPreamble ? 1 : 0;
  const secIdx = blockIndex - firstSectionBlock;
  if (secIdx < 0 || secIdx >= doc.sections.length) return null;
  return secIdx;
}

function hasVirtualLeadingSection(doc: RawDocument): boolean {
  return doc.preambleLines.join("\n").trim() !== "";
}

function resolveSectionAlignment(
  doc: RawDocument,
  sectionCount: number,
): { virtualLeading: boolean; effectiveCount: number } | null {
  if (sectionCount === doc.sections.length) {
    return { virtualLeading: false, effectiveCount: sectionCount };
  }
  if (
    hasVirtualLeadingSection(doc) &&
    sectionCount === doc.sections.length + 1
  ) {
    return { virtualLeading: true, effectiveCount: sectionCount - 1 };
  }
  return null;
}

/**
 * 将原始稿按独占行的 `[段落名]` 切成块，用于 raw 列内拖拽排序后拼回。
 */
export function splitRawIntoSectionBlocks(raw: string): RawSectionBlock[] {
  const doc = parseRawDocument(raw);
  const blocks: RawSectionBlock[] = [];
  if (hasPreambleBlock(doc)) {
    blocks.push({ label: "", body: doc.preambleLines.join("\n") });
  }
  for (const sec of doc.sections) {
    blocks.push({
      label: sec.label,
      body: sec.bodyLines.join("\n"),
    });
  }
  return blocks;
}

function arrayMoveBlocks<T>(arr: readonly T[], from: number, to: number): T[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  if (item === undefined) return [...arr];
  next.splice(to, 0, item);
  return next;
}

function arrayMoveFlags(arr: readonly boolean[], from: number, to: number): boolean[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  if (item === undefined) return [...arr];
  next.splice(to, 0, item);
  return next;
}

/**
 * 将 `splitRawIntoSectionBlocks` 切成的前若干块视为「不参与段落排序」的前缀
 *（如 `Title:` 等元数据、或解析器不会单独成段的空 `[标签]` 块），
 * 仅对尾部与 `sectionCount` 等长的块序列做拖拽重排后拼回 raw。
 *
 * 这样可与 `parseUgText` 得到的 `sections.length` 对齐：解析器会吃掉元数据行、
 * 且不会 push 空段落，往往比「块数」少。
 */
export function reorderRawSectionBlocksForDrag(
  raw: string,
  sectionCount: number,
  from: number,
  to: number,
): string | null {
  if (sectionCount <= 0) return null;
  const doc = parseRawDocument(raw);
  const aligned = resolveSectionAlignment(doc, sectionCount);
  if (!aligned) return null;
  const prefixCount = doc.sections.length - aligned.effectiveCount;
  const sync = doc.sections.slice(prefixCount);
  const fromAdj = aligned.virtualLeading ? from - 1 : from;
  const toAdj = aligned.virtualLeading ? to - 1 : to;
  if (
    fromAdj < 0 ||
    toAdj < 0 ||
    fromAdj >= sync.length ||
    toAdj >= sync.length
  ) {
    return null;
  }
  const nextSync = arrayMoveBlocks(sync, fromAdj, toAdj);
  const nextDoc: RawDocument = {
    preambleLines: [...doc.preambleLines],
    sections: [...doc.sections.slice(0, prefixCount), ...nextSync],
  };
  return serializeRawDocument(nextDoc);
}

/**
 * 全部块参与排序（无「多出的前缀块」时使用）。
 */
export function reorderSectionBlocksInRaw(
  raw: string,
  from: number,
  to: number,
): string | null {
  const blocks = splitRawIntoSectionBlocks(raw);
  return reorderRawSectionBlocksForDrag(raw, blocks.length, from, to);
}

/** 在指定块后插入一份相同内容的块（用于「复制段落」）。 */
export function duplicateRawSectionBlockAt(
  raw: string,
  index: number,
): string | null {
  const doc = parseRawDocument(raw);
  const count = blockCountFromDoc(doc);
  if (index < 0 || index >= count) return null;
  const sectionIndex = blockIndexToSectionIndex(doc, index);
  if (sectionIndex === null) return null;
  const src = doc.sections[sectionIndex]!;
  const copy = {
    ...src,
    bodyLines: [...src.bodyLines],
  };
  const nextSections = [
    ...doc.sections.slice(0, sectionIndex + 1),
    copy,
    ...doc.sections.slice(sectionIndex + 1),
  ];
  return serializeRawDocument({ preambleLines: [...doc.preambleLines], sections: nextSections });
}

/** 删除指定索引的块。删至 0 块时返回空字符串。 */
export function deleteRawSectionBlockAt(
  raw: string,
  index: number,
): string | null {
  const doc = parseRawDocument(raw);
  const count = blockCountFromDoc(doc);
  if (index < 0 || index >= count) return null;
  const sectionIndex = blockIndexToSectionIndex(doc, index);
  if (sectionIndex === null) return null;
  const nextSections = doc.sections.filter((_, i) => i !== sectionIndex);
  if (nextSections.length === 0 && doc.preambleLines.length === 0) return "";
  return serializeRawDocument({
    preambleLines: [...doc.preambleLines],
    sections: nextSections,
  });
}

function splitRawWithSectionGapBeforeMap(raw: string): {
  normalizedRaw: string;
  sectionGapBeforeByBlock: boolean[];
} {
  const normalizedRaw = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const doc = parseRawDocument(normalizedRaw);
  const sectionGapBeforeByBlock = new Array<boolean>(blockCountFromDoc(doc)).fill(false);
  const hasPreamble = hasPreambleBlock(doc);
  for (let i = 0; i < doc.sections.length; i++) {
    const blockIdx = (hasPreamble ? 1 : 0) + i;
    sectionGapBeforeByBlock[blockIdx] = doc.sections[i]!.leadingBlankLines > 0;
  }
  return { normalizedRaw, sectionGapBeforeByBlock };
}

function joinSectionBlocksToRawWithPerBlockGap(
  blocks: RawSectionBlock[],
  sectionGapBeforeByBlock: boolean[],
): string {
  if (blocks.length === 0) return "";
  const parts: string[] = [];
  for (const b of blocks) {
    const body = b.body.replace(/\n+$/, "");
    const lab = b.label.trim();
    if (lab) {
      parts.push(body.trim() === "" ? `[${lab}]` : `[${lab}]\n${body}`);
    } else if (body.trim() !== "") {
      parts.push(body);
    } else {
      parts.push(EMPTY_UNTAGGED_BLOCK_BODY);
    }
  }
  let out = parts[0] ?? "";
  for (let i = 1; i < parts.length; i++) {
    out += sectionGapBeforeByBlock[i] ? "\n\n" : "\n";
    out += parts[i];
  }
  return out.trimEnd();
}

export function rawBlockIndexForSyncedSection(
  raw: string,
  sectionCount: number,
  sectionIndex: number,
): number | null {
  if (sectionCount <= 0) return null;
  const doc = parseRawDocument(raw);
  const blocks = blockCountFromDoc(doc);
  if (blocks < sectionCount) return null;
  if (sectionIndex < 0 || sectionIndex >= sectionCount) return null;
  return blocks - sectionCount + sectionIndex;
}

export function addBlankLineBeforeSection(
  raw: string,
  sectionCount: number,
  sectionIndex: number,
): string | null {
  const doc = parseRawDocument(raw);
  const aligned = resolveSectionAlignment(doc, sectionCount);
  if (!aligned) return null;
  const sectionIndexAdj = aligned.virtualLeading ? sectionIndex - 1 : sectionIndex;
  if (sectionIndexAdj < 0 || sectionIndexAdj >= aligned.effectiveCount) return null;
  const prefixCount = doc.sections.length - aligned.effectiveCount;
  const target = prefixCount + sectionIndexAdj;
  const cur = doc.sections[target];
  if (!cur) return null;
  if (cur.leadingBlankLines > 0) return raw;
  const nextSections = doc.sections.map((sec, idx) =>
    idx === target ? { ...sec, leadingBlankLines: sec.leadingBlankLines + 1 } : sec,
  );
  return serializeRawDocument({ preambleLines: [...doc.preambleLines], sections: nextSections });
}

export function removeBlankLineBeforeSection(
  raw: string,
  sectionCount: number,
  sectionIndex: number,
): string | null {
  const doc = parseRawDocument(raw);
  const aligned = resolveSectionAlignment(doc, sectionCount);
  if (!aligned) return null;
  const sectionIndexAdj = aligned.virtualLeading ? sectionIndex - 1 : sectionIndex;
  if (sectionIndexAdj < 0 || sectionIndexAdj >= aligned.effectiveCount) return null;
  const prefixCount = doc.sections.length - aligned.effectiveCount;
  const target = prefixCount + sectionIndexAdj;
  const cur = doc.sections[target];
  if (!cur) return null;
  if (cur.leadingBlankLines <= 0) return raw;
  const nextSections = doc.sections.map((sec, idx) =>
    idx === target
      ? { ...sec, leadingBlankLines: Math.max(0, sec.leadingBlankLines - 1) }
      : sec,
  );
  return serializeRawDocument({ preambleLines: [...doc.preambleLines], sections: nextSections });
}

/** 将段落块拼回 raw（块之间空一行） */
export function joinSectionBlocksToRaw(
  blocks: RawSectionBlock[],
  sectionSeparator: "\n" | "\n\n" = "\n\n",
): string {
  const parts: string[] = [];
  for (const b of blocks) {
    const body = b.body.replace(/\n+$/, "");
    const lab = b.label.trim();
    if (lab) {
      parts.push(body.trim() === "" ? `[${lab}]` : `[${lab}]\n${body}`);
    } else if (body.trim() !== "") {
      parts.push(body);
    } else {
      parts.push(EMPTY_UNTAGGED_BLOCK_BODY);
    }
  }
  const joined = parts.join(sectionSeparator).trimEnd();
  return joined;
}
