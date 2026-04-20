import type { LayoutUnit, RenderFragment, UgToken, UgUnit } from "@/lib/layout/ugTypes";
import type { RowModel } from "@/lib/layout/rowModelTypes";

function tokensToText(tokens: UgToken[]): string {
  return tokens
    .map((t) => (t.type === "space" ? t.value.replace(/ /g, "\u00A0") : t.value))
    .join("");
}

function renderFragments(unit: UgUnit, fragments: RenderFragment[]): HTMLElement {
  if (unit.kind === "sectionTitle") {
    const el = document.createElement("div");
    el.className = "_6yV4q sectionTitle";
    el.textContent = unit.title;
    return el;
  }
  if (unit.kind === "emptyLine") {
    const el = document.createElement("div");
    el.className = "_6yV4q emptyLine";
    el.textContent = "\u00A0";
    return el;
  }

  const root = document.createElement("div");
  root.className = "CMdAe";
  for (const frag of fragments) {
    const chordRow = document.createElement("div");
    chordRow.className = "_6yV4q ug-row-chord";
    const chordSpan = document.createElement("span");
    chordSpan.className = "c2VLQ eSJpP";
    chordSpan.textContent = tokensToText(frag.chordTokens);
    chordRow.appendChild(chordSpan);
    root.appendChild(chordRow);

    const lyricRow = document.createElement("div");
    lyricRow.className = "_6yV4q ug-row-lyric";
    lyricRow.textContent = tokensToText(frag.lyricTokens);
    root.appendChild(lyricRow);
  }
  return root;
}

function renderRow(row: RowModel): HTMLElement {
  if (row.rowKind === "sectionTitle") {
    const el = document.createElement("div");
    el.className = "_6yV4q sectionTitle";
    el.textContent = row.title ?? "";
    return el;
  }
  if (row.rowKind === "empty") {
    const el = document.createElement("div");
    el.className = "_6yV4q emptyLine";
    el.textContent = "\u00A0";
    return el;
  }
  const el = document.createElement("div");
  el.className = `_6yV4q ${row.rowKind === "cmdaeChord" ? "ug-row-chord" : "ug-row-lyric"}`;
  if (row.rowKind === "cmdaeChord") {
    const span = document.createElement("span");
    span.className = "c2VLQ eSJpP";
    span.textContent = tokensToText(row.chordTokens);
    el.appendChild(span);
    return el;
  }
  el.textContent = tokensToText(row.lyricTokens);
  return el;
}

function applyMeasurementCssVars(host: HTMLElement, cssVars?: Record<string, string>) {
  host.className = "ug-score-root _22BVQ";
  if (!cssVars) return;
  for (const [key, value] of Object.entries(cssVars)) {
    host.style.setProperty(key, value);
  }
}

export function measureLayoutUnits(
  units: Omit<LayoutUnit, "measuredHeight">[],
  columnWidthPx: number,
  cssVars?: Record<string, string>,
): LayoutUnit[] {
  const host = document.createElement("div");
  host.style.position = "absolute";
  host.style.visibility = "hidden";
  host.style.pointerEvents = "none";
  host.style.left = "-99999px";
  host.style.top = "0";
  host.style.width = `${Math.max(1, columnWidthPx)}px`;
  applyMeasurementCssVars(host, cssVars);
  document.body.appendChild(host);

  try {
    const measured: LayoutUnit[] = [];
    for (const u of units) {
      const node = renderFragments(u.unit, u.fragments);
      host.appendChild(node);
      const rectH = node.getBoundingClientRect().height;
      const cs = window.getComputedStyle(node);
      const marginTop = Number.parseFloat(cs.marginTop) || 0;
      const marginBottom = Number.parseFloat(cs.marginBottom) || 0;
      const h = Math.ceil(rectH + marginTop + marginBottom);
      measured.push({ ...u, measuredHeight: Math.max(1, h) });
      host.removeChild(node);
    }
    return measured;
  } finally {
    host.remove();
  }
}

export function measureRows(
  rows: RowModel[],
  columnWidthPx: number,
  cssVars?: Record<string, string>,
): RowModel[] {
  const host = document.createElement("div");
  host.style.position = "absolute";
  host.style.visibility = "hidden";
  host.style.pointerEvents = "none";
  host.style.left = "-99999px";
  host.style.top = "0";
  host.style.width = `${Math.max(1, columnWidthPx)}px`;
  applyMeasurementCssVars(host, cssVars);
  document.body.appendChild(host);
  try {
    const measured = rows.map((row) => {
      const node = renderRow(row);
      host.appendChild(node);
      const rectH = node.getBoundingClientRect().height;
      const cs = window.getComputedStyle(node);
      const marginTop = Number.parseFloat(cs.marginTop) || 0;
      const marginBottom = Number.parseFloat(cs.marginBottom) || 0;
      const h = Math.ceil(rectH + marginTop + marginBottom);
      host.removeChild(node);
      return { ...row, heightPx: Math.max(1, h) };
    });
    return measured;
  } finally {
    host.remove();
  }
}

