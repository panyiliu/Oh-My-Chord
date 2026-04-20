import type { StyleConfig } from "@/lib/types";
import type { PrintPaperSize } from "@/lib/printPaper";

export type PrintSnapshotPayload = {
  id?: string;
  title: string;
  artist?: string;
  rawText: string;
  style?: StyleConfig;
};

export type PrintViewState = {
  songId: string;
  snapshot: PrintSnapshotPayload;
  paper: PrintPaperSize;
  fontStep: number;
  twoColumnMode: boolean;
  twoColumnGapEm?: number;
  showMeta: boolean;
};

export function parsePrintSnapshotParam(
  raw: string | null,
): PrintSnapshotPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PrintSnapshotPayload;
    if (!parsed?.title || typeof parsed.rawText !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildPrintViewHref(state: PrintViewState): string {
  const qp = new URLSearchParams({
    paper: state.paper,
    font_size: String(state.fontStep),
    two_col: state.twoColumnMode ? "1" : "0",
    show_meta: state.showMeta ? "1" : "0",
    snapshot: JSON.stringify(state.snapshot),
  });
  if (typeof state.twoColumnGapEm === "number") {
    qp.set("col_gap", String(state.twoColumnGapEm));
  }
  return `/print/${state.songId}?${qp.toString()}`;
}
