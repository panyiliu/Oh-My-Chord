import type { Song, StyleConfig } from "@/lib/types";
import type { PrintSnapshotPayload } from "@/lib/printViewSnapshot";

export type ExportPaperSize =
  | { kind: "A4" }
  | { kind: "Letter" }
  | { kind: "Custom"; widthMm: number; heightMm: number };

export type ExportMarginsMm = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type ExportPdfRequest = {
  /** 若未来服务端有持久化存储，可只传 songId 由服务端加载。当前实现以 payload 为准。 */
  songId?: string;
  song: Pick<Song, "title" | "artist"> & { id?: string };
  rawText: string;
  style: StyleConfig;

  paper: ExportPaperSize;
  marginsMm: ExportMarginsMm;

  twoColumn: boolean;
  twoColumnGapEm?: number;

  includeMeta: boolean;
  /**
   * 可选：指定打印视图 URL（/print/:songId?...）。
   * 提供后服务端将直接以该页面作为导出源，保证与打印视图一致。
   */
  printUrl?: string;
  /**
   * Optional trace id for snapshot provenance.
   * Recommended: snapshot_key token when available, otherwise a deterministic fallback id.
   */
  snapshotTraceId?: string;
  /** Snapshot-level print prefs used to keep /print export context deterministic. */
  snapshotPrintPrefs?: PrintSnapshotPayload["printPrefs"];

  /** 允许覆盖少量样式字段（例如导出字号步进）；字段必须属于 StyleConfig */
  styleOverrides?: Partial<StyleConfig>;

  /** 导出路径的兜底能力开关（默认由服务端决定） */
  exportFeatureFlags?: {
    pageRanges?: boolean;
  };
};

export type ExportPdfErrorResponse = {
  code:
    | "BAD_REQUEST"
    | "UNSUPPORTED"
    | "EXPORT_FAILED"
    | "TIMEOUT"
    | "INTERNAL";
  message: string;
  details?: unknown;
};

