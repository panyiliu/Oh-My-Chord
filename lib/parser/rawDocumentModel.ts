const SECTION_LINE = /^\[([^\]]+)\]\s*$/;

export type RawSectionNode = {
  label: string;
  headingLine: string;
  leadingBlankLines: number;
  bodyLines: string[];
};

export type RawDocument = {
  preambleLines: string[];
  sections: RawSectionNode[];
};

function countTrailingBlankLines(lines: string[]): number {
  let n = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    if ((lines[i] ?? "").trim() !== "") break;
    n++;
  }
  return n;
}

function stripTrailingBlankLines(lines: string[], count: number): string[] {
  if (count <= 0) return [...lines];
  return lines.slice(0, Math.max(0, lines.length - count));
}

export function parseRawDocument(raw: string): RawDocument {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  const headingIdx: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (SECTION_LINE.test((lines[i] ?? "").trim())) {
      headingIdx.push(i);
    }
  }
  if (headingIdx.length === 0) {
    return {
      preambleLines: lines,
      sections: [],
    };
  }

  const sections: RawSectionNode[] = [];
  for (let i = 0; i < headingIdx.length; i++) {
    const start = headingIdx[i]!;
    const end = i + 1 < headingIdx.length ? headingIdx[i + 1]! : lines.length;
    const headingLine = lines[start] ?? "";
    const m = headingLine.trim().match(SECTION_LINE);
    const label = (m?.[1] ?? "").trim();
    const bodyLines = lines.slice(start + 1, end);
    sections.push({
      label,
      headingLine,
      leadingBlankLines: 0,
      bodyLines,
    });
  }

  let preambleLines = lines.slice(0, headingIdx[0]!);

  // Convert "trailing blanks before heading" into heading-owned leadingBlankLines.
  if (sections.length > 0) {
    const firstGap = countTrailingBlankLines(preambleLines);
    preambleLines = stripTrailingBlankLines(preambleLines, firstGap);
    sections[0]!.leadingBlankLines = firstGap;
  }

  for (let i = 1; i < sections.length; i++) {
    const prev = sections[i - 1]!;
    const gap = countTrailingBlankLines(prev.bodyLines);
    prev.bodyLines = stripTrailingBlankLines(prev.bodyLines, gap);
    sections[i]!.leadingBlankLines = gap;
  }

  return { preambleLines, sections };
}

export function serializeRawDocument(doc: RawDocument): string {
  const out: string[] = [];
  out.push(...doc.preambleLines);
  for (const sec of doc.sections) {
    const gap = Math.max(0, Math.trunc(sec.leadingBlankLines));
    for (let i = 0; i < gap; i++) out.push("");
    out.push(sec.headingLine);
    out.push(...sec.bodyLines);
  }
  return out.join("\n");
}
