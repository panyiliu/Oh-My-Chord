"use client";

import { useEffect, useMemo, useState } from "react";
import {
  clearChordRecognition,
  readChordRecognition,
  writeChordRecognition,
} from "@/lib/chordRecognitionPrefs";
import { DEFAULT_UG_TEMPLATE } from "@/lib/parser/ugSourceParser";
import {
  clearUgTemplate,
  readUgTemplate,
  validateUgTemplateInput,
  writeUgTemplate,
} from "@/lib/ugTemplatePrefs";
import {
  buildChordTokenRegExp,
  DEFAULT_CHORD_LINE_RATIO,
  DEFAULT_CHORD_SUFFIX_PART,
  DEFAULT_PAREN_ANNOTATION_PATTERN,
  DEFAULT_USE_TONAL_FALLBACK,
  mergeChordSuffixParts,
  validateChordRecognitionInput,
} from "@/lib/parser/chordRecognitionConfig";
import { readFetchApiToken, writeFetchApiToken } from "@/lib/fetchPrefs";
import { readTmpRawDumpPrefs, writeTmpRawDumpPrefs } from "@/lib/tmpRawDumpPrefs";
import type { Playlist, Song } from "@/lib/types";
import { useStudioStore } from "@/store/useStudioStore";
import { PromptConfirmModal } from "@/components/chord-studio/PromptConfirmModal";

export function SettingsModal() {
  const open = useStudioStore((s) => s.settingsOpen);
  const setOpen = useStudioStore((s) => s.setSettingsOpen);
  const replaceAll = useStudioStore((s) => s.replaceAll);
  const [chordSuffixPart, setChordSuffixPart] = useState(
    DEFAULT_CHORD_SUFFIX_PART,
  );
  const [chordLineRatio, setChordLineRatio] = useState(
    DEFAULT_CHORD_LINE_RATIO,
  );
  const [parenAnnotationPattern, setParenAnnotationPattern] = useState(
    DEFAULT_PAREN_ANNOTATION_PATTERN,
  );
  const [useTonalFallback, setUseTonalFallback] = useState(
    DEFAULT_USE_TONAL_FALLBACK,
  );
  const [fetchApiToken, setFetchApiToken] = useState("");
  const [chordRecoMessage, setChordRecoMessage] = useState<string | null>(null);
  const [ugTemplateMessage, setUgTemplateMessage] = useState<string | null>(null);
  const [ugTitleArtistPattern, setUgTitleArtistPattern] = useState(
    DEFAULT_UG_TEMPLATE.titleArtistPattern,
  );
  const [ugKeyPattern, setUgKeyPattern] = useState(DEFAULT_UG_TEMPLATE.keyPattern);
  const [ugCapoPattern, setUgCapoPattern] = useState(
    DEFAULT_UG_TEMPLATE.capoPattern,
  );
  const [ugStartBoundaryPattern, setUgStartBoundaryPattern] = useState(
    DEFAULT_UG_TEMPLATE.startBoundaryPattern,
  );
  const [ugStopBoundaryPattern, setUgStopBoundaryPattern] = useState(
    DEFAULT_UG_TEMPLATE.stopBoundaryPattern,
  );
  const [ugUiNoisePattern, setUgUiNoisePattern] = useState(
    DEFAULT_UG_TEMPLATE.uiNoisePattern,
  );
  const [ugTemplateOpen, setUgTemplateOpen] = useState(false);
  const [tmpDumpEnabled, setTmpDumpEnabled] = useState(false);
  const [tmpRetentionDays, setTmpRetentionDays] = useState(14);
  const [tmpMessage, setTmpMessage] = useState<string | null>(null);
  const [tmpLoading, setTmpLoading] = useState(false);
  const [tmpStats, setTmpStats] = useState<{
    baseDirAbs: string;
    baseDirRel: string;
    totalRecords: number;
    totalBytes: number;
    duplicateEntries: number;
    prunedCount: number;
    lastPrunedAt: number;
    bucketStats?: {
      api: {
        totalRecords: number;
        totalBytes: number;
        duplicateEntries: number;
        prunedCount: number;
        lastPrunedAt: number;
      };
      simulate: {
        totalRecords: number;
        totalBytes: number;
        duplicateEntries: number;
        prunedCount: number;
        lastPrunedAt: number;
      };
    };
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importConfirmOpen, setImportConfirmOpen] = useState(false);
  const [pendingImportData, setPendingImportData] = useState<{
    songs: Song[];
    playlists: Playlist[];
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setChordRecoMessage(null);
    const p = readChordRecognition();
    setChordSuffixPart(
      (p?.chordSuffixPart?.trim() || DEFAULT_CHORD_SUFFIX_PART).trim(),
    );
    setChordLineRatio(
      typeof p?.chordLineRatio === "number"
        ? p.chordLineRatio
        : DEFAULT_CHORD_LINE_RATIO,
    );
    setParenAnnotationPattern(
      (p?.parenAnnotationPattern?.trim() ||
        DEFAULT_PAREN_ANNOTATION_PATTERN) as string,
    );
    setUseTonalFallback(
      p?.useTonalFallback === false ? false : DEFAULT_USE_TONAL_FALLBACK,
    );
    setUgTemplateOpen(false);
    setUgTemplateMessage(null);
    const ug = readUgTemplate();
    setUgTitleArtistPattern(ug.titleArtistPattern);
    setUgKeyPattern(ug.keyPattern);
    setUgCapoPattern(ug.capoPattern);
    setUgStartBoundaryPattern(ug.startBoundaryPattern);
    setUgStopBoundaryPattern(ug.stopBoundaryPattern);
    setUgUiNoisePattern(ug.uiNoisePattern);

    const tp = readTmpRawDumpPrefs();
    setTmpDumpEnabled(tp.tmpDumpEnabled);
    setTmpRetentionDays(tp.tmpRetentionDays);
    setTmpMessage(null);
    setTmpStats(null);

    void (async () => {
      try {
        setTmpLoading(true);
        const sResp = await fetch("/api/tmp-raw-dump/stats");
        const sJson = (await sResp.json()) as {
          status?: string;
          stats?: typeof tmpStats;
        };
        if (sJson?.status === "success" && sJson.stats) {
          setTmpStats(sJson.stats);
        }
      } catch {
        setTmpMessage("TMP 信息加载失败");
      } finally {
        setTmpLoading(false);
      }
    })();
    setFetchApiToken(readFetchApiToken());
  }, [open]);

  const chordTokenPreview = useMemo(() => {
    const re = buildChordTokenRegExp(chordSuffixPart);
    return re ? re.toString() : "（后缀片段无效，无法生成正则）";
  }, [chordSuffixPart]);

  const exportJson = () => {
    const st = useStudioStore.getState();
    const payload = {
      version: 1,
      exportedAt: Date.now(),
      songs: st.songs,
      playlists: st.playlists,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `chordly-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    let data: { songs?: unknown; playlists?: unknown };
    try {
      const text = await file.text();
      data = JSON.parse(text) as { songs?: unknown; playlists?: unknown };
    } catch {
      setImportError("无法解析 JSON 文件。");
      return;
    }
    if (!Array.isArray(data.songs) || !Array.isArray(data.playlists)) {
      setImportError("备份文件格式不正确。");
      return;
    }
    setImportError(null);
    setPendingImportData({
      songs: data.songs as Song[],
      playlists: data.playlists as Playlist[],
    });
    setImportConfirmOpen(true);
  };

  if (!open) return null;

  return (
    <div
      className="chord-studio-no-print fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="cs-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[var(--surface)] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="settings-title" className="cs-font-display text-lg font-semibold">
            设置
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cs-btn cs-btn-ghost h-auto rounded-lg px-3 py-1.5 text-sm text-[var(--muted)] transition"
          >
            关闭
          </button>
        </div>
        <p className="mb-4 text-sm text-[var(--muted)]">
          导出/导入完整本地曲库（歌曲与文件夹）。
        </p>
        {importError ? (
          <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {importError}
          </p>
        ) : null}
        <section className="mb-6 border-b border-[var(--hair)] pb-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                解析模板
              </h3>
              <p className="text-xs text-[var(--muted)]">
                UG 模板作为二级目录，默认收起。
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUgTemplateOpen((v) => !v)}
              className="cs-btn cs-btn-secondary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
              aria-expanded={ugTemplateOpen}
            >
              {ugTemplateOpen ? "收起 UG 模板" : "展开 UG 模板"}
            </button>
          </div>
          {!ugTemplateOpen ? null : (
            <div className="rounded-xl border border-[var(--hair)] bg-stone-50/70 p-3 dark:bg-stone-900/30">
              <p className="mb-3 text-xs leading-relaxed text-[var(--muted)]">
                仅支持 Ultimate Guitar 来源。模板仅允许编辑正则参数，不执行脚本代码。
              </p>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            标题/艺人识别（titleArtistPattern）
            <input
              type="text"
              value={ugTitleArtistPattern}
              onChange={(e) => setUgTitleArtistPattern(e.target.value)}
              spellCheck={false}
              className="cs-control mt-1 w-full font-mono text-xs text-stone-900"
            />
          </label>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            Key 识别（keyPattern）
            <input
              type="text"
              value={ugKeyPattern}
              onChange={(e) => setUgKeyPattern(e.target.value)}
              spellCheck={false}
              className="cs-control mt-1 w-full font-mono text-xs text-stone-900"
            />
          </label>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            Capo 识别（capoPattern）
            <input
              type="text"
              value={ugCapoPattern}
              onChange={(e) => setUgCapoPattern(e.target.value)}
              spellCheck={false}
              className="cs-control mt-1 w-full font-mono text-xs text-stone-900"
            />
          </label>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            正文起点（startBoundaryPattern）
            <input
              type="text"
              value={ugStartBoundaryPattern}
              onChange={(e) => setUgStartBoundaryPattern(e.target.value)}
              spellCheck={false}
              className="cs-control mt-1 w-full font-mono text-xs text-stone-900"
            />
          </label>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            终止行（stopBoundaryPattern）
            <input
              type="text"
              value={ugStopBoundaryPattern}
              onChange={(e) => setUgStopBoundaryPattern(e.target.value)}
              spellCheck={false}
              className="cs-control mt-1 w-full font-mono text-xs text-stone-900"
            />
          </label>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            噪音过滤（uiNoisePattern）
            <textarea
              value={ugUiNoisePattern}
              onChange={(e) => setUgUiNoisePattern(e.target.value)}
              spellCheck={false}
              rows={3}
              className="mt-1 w-full resize-y rounded-xl border border-stone-300 bg-white p-2 font-mono text-xs text-stone-900"
            />
          </label>
          {ugTemplateMessage ? (
            <p className="mb-2 text-xs text-amber-800 dark:text-amber-200">
              {ugTemplateMessage}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const v = validateUgTemplateInput({
                  titleArtistPattern: ugTitleArtistPattern,
                  keyPattern: ugKeyPattern,
                  capoPattern: ugCapoPattern,
                  startBoundaryPattern: ugStartBoundaryPattern,
                  stopBoundaryPattern: ugStopBoundaryPattern,
                  uiNoisePattern: ugUiNoisePattern,
                });
                if (!v.ok) {
                  setUgTemplateMessage(v.message);
                  return;
                }
                writeUgTemplate(v.saved);
                setUgTemplateMessage("UG 模板已保存，点击解析时生效。");
              }}
              className="cs-btn cs-btn-primary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              保存 UG 模板
            </button>
            <button
              type="button"
              onClick={() => {
                clearUgTemplate();
                setUgTitleArtistPattern(DEFAULT_UG_TEMPLATE.titleArtistPattern);
                setUgKeyPattern(DEFAULT_UG_TEMPLATE.keyPattern);
                setUgCapoPattern(DEFAULT_UG_TEMPLATE.capoPattern);
                setUgStartBoundaryPattern(DEFAULT_UG_TEMPLATE.startBoundaryPattern);
                setUgStopBoundaryPattern(DEFAULT_UG_TEMPLATE.stopBoundaryPattern);
                setUgUiNoisePattern(DEFAULT_UG_TEMPLATE.uiNoisePattern);
                setUgTemplateMessage("已恢复 UG 默认模板。");
              }}
              className="cs-btn cs-btn-secondary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              恢复 UG 默认模板
            </button>
          </div>
            </div>
          )}
        </section>
        <section className="mb-6 border-b border-[var(--hair)] pb-6">
          <h3 className="mb-2 text-sm font-semibold text-[var(--ink)]">
            TMP 原始抓取数据（RAW）
          </h3>
          <p className="mb-3 text-xs leading-relaxed text-[var(--muted)]">
            开启后，抓取成功会把抓取到的源页面 HTML 落盘到项目的隐藏目录，用于离线分析与去重统计。
          </p>
          <label className="mb-2 flex cursor-pointer items-start gap-2 text-xs text-[var(--muted)]">
            <input
              type="checkbox"
              checked={tmpDumpEnabled}
              onChange={(e) => {
                const v = e.target.checked;
                setTmpDumpEnabled(v);
                writeTmpRawDumpPrefs({
                  tmpDumpEnabled: v,
                  tmpRetentionDays,
                });
              }}
              className="mt-0.5"
            />
            <span>开启 TMP dump</span>
          </label>
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <label className="text-xs text-[var(--muted)]">
              保留天数
              <select
                value={tmpRetentionDays}
                onChange={(e) => {
                  const n = Number.parseInt(e.target.value, 10);
                  const v = Number.isFinite(n) ? Math.max(0, n) : 14;
                  setTmpRetentionDays(v);
                  writeTmpRawDumpPrefs({
                    tmpDumpEnabled: tmpDumpEnabled,
                    tmpRetentionDays: v,
                  });
                }}
                className="ml-2 rounded-xl border border-stone-300 bg-white px-2 py-1 text-xs text-stone-900"
              >
                <option value={7}>7</option>
                <option value={14}>14</option>
                <option value={30}>30</option>
              </select>
            </label>
            <button
              type="button"
              onClick={async () => {
                try {
                  setTmpMessage(null);
                  await fetch("/api/tmp-raw-dump/clear", { method: "POST" });
                  setTmpStats(null);
                  const sResp = await fetch("/api/tmp-raw-dump/stats");
                  const sJson = (await sResp.json()) as {
                    status?: string;
                    stats?: typeof tmpStats;
                  };
                  if (sJson.status === "success" && sJson.stats) setTmpStats(sJson.stats);
                } catch {
                  setTmpMessage("清空失败");
                }
              }}
              className="cs-btn cs-btn-secondary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
              disabled={tmpLoading}
            >
              清空 TMP
            </button>
          </div>

          {tmpMessage ? (
            <p className="mb-2 text-xs text-amber-800 dark:text-amber-200">
              {tmpMessage}
            </p>
          ) : null}

          <div className="rounded-xl border border-[var(--hair)] bg-stone-50/70 p-3 dark:bg-stone-900/30">
            <div className="mb-2 text-xs text-[var(--muted)]">
              {tmpStats ? (
                <>
                    路径：{tmpStats.baseDirAbs} · 记录：{tmpStats.totalRecords} · 总大小：{tmpStats.totalBytes}B
                </>
              ) : (
                "正在加载 TMP 统计..."
              )}
            </div>
            <div className="mb-2 text-xs text-[var(--muted)]">
              重复命中（hitCount&gt;1）：{tmpStats ? tmpStats.duplicateEntries : 0}
            </div>
              {tmpStats?.bucketStats ? (
                <div className="mb-2 text-xs text-[var(--muted)]">
                  API：{tmpStats.bucketStats.api.totalRecords} · 模拟：{tmpStats.bucketStats.simulate.totalRecords}
                </div>
              ) : null}
          </div>
        </section>
        <section className="mb-6 border-b border-[var(--hair)] pb-6">
          <h3 className="mb-2 text-sm font-semibold text-[var(--ink)]">
            和弦识别（高级）
          </h3>
          <p className="mb-3 text-xs leading-relaxed text-[var(--muted)]">
            根模板固定为{" "}
            <code className="rounded bg-stone-200/60 px-1 py-0.5 text-[11px] dark:bg-stone-700/80">
              ^[A-GH](#|b)?(?:…后缀…)*(?:/[A-GH](#|b)?)?$
            </code>
            ，中间「后缀」为下面编辑的{" "}
            <strong>正则片段</strong>（用{" "}
            <code className="text-[11px]">|</code> 连接多选分支；<strong>较长分支须写在较短之前</strong>
            ，否则如 <code className="text-[11px]">7</code> 会先截断{" "}
            <code className="text-[11px]">7sus4</code>）。行级配对逻辑仍在代码{" "}
            <code className="text-[11px]">ugParser.ts</code> 中。升级后若你曾保存过旧后缀，可用「合并默认后缀」把新版内置片段并进来（顺序以内置为准），与「恢复默认」不同。
          </p>
          <p className="mb-1 text-xs font-medium text-[var(--muted)]">
            当前和弦 token 完整正则（只读预览）
          </p>
          <pre className="mb-3 max-h-28 overflow-auto rounded-lg border border-stone-200 bg-stone-100/80 p-2 text-[11px] leading-snug text-stone-800 dark:border-stone-600 dark:bg-stone-900/40 dark:text-stone-200">
            {chordTokenPreview}
          </pre>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            后缀片段（chordSuffixPart）
            <textarea
              value={chordSuffixPart}
              onChange={(e) => setChordSuffixPart(e.target.value)}
              spellCheck={false}
              rows={4}
              className="mt-1 w-full resize-y rounded-xl border border-stone-300 bg-white p-2 font-mono text-xs text-stone-900"
            />
          </label>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            和弦行阈值：命中 token 比例 ≥{" "}
            <input
              type="number"
              min={0.3}
              max={1}
              step={0.05}
              value={chordLineRatio}
              onChange={(e) =>
                setChordLineRatio(Number.parseFloat(e.target.value) || 0.6)
              }
              className="cs-control mt-1 w-24 text-sm"
            />
          </label>
          <label className="mb-2 flex cursor-pointer items-start gap-2 text-xs text-[var(--muted)]">
            <input
              type="checkbox"
              checked={useTonalFallback}
              onChange={(e) => setUseTonalFallback(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              正则未命中时使用 Tonal 回退（默认开启；带长度/大写/解析结果门禁，减轻歌词误判）
            </span>
          </label>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            说明行正则（整行匹配，如{" "}
            <code className="text-[11px]">(3rd ending)</code>）
            <input
              type="text"
              value={parenAnnotationPattern}
              onChange={(e) => setParenAnnotationPattern(e.target.value)}
              spellCheck={false}
              className="cs-control mt-1 w-full font-mono text-xs text-stone-900"
            />
          </label>
          {chordRecoMessage ? (
            <p className="mb-2 text-xs text-amber-800 dark:text-amber-200">
              {chordRecoMessage}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const v = validateChordRecognitionInput({
                  chordSuffixPart,
                  chordLineRatio,
                  parenAnnotationPattern,
                  useTonalFallback,
                });
                if (!v.ok) {
                  setChordRecoMessage(v.message);
                  return;
                }
                writeChordRecognition(v.saved);
                setChordRecoMessage("已保存，重新解析或编辑原始稿后生效。");
              }}
              className="cs-btn cs-btn-primary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              保存识别设置
            </button>
            <button
              type="button"
              onClick={() => {
                setChordSuffixPart((cur) =>
                  mergeChordSuffixParts(cur, DEFAULT_CHORD_SUFFIX_PART),
                );
                setChordRecoMessage(
                  "已合并内置默认后缀（内置顺序优先，并保留你独有的分支）。保存后生效。",
                );
              }}
              className="cs-btn cs-btn-secondary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              合并默认后缀
            </button>
            <button
              type="button"
              onClick={() => {
                clearChordRecognition();
                setChordSuffixPart(DEFAULT_CHORD_SUFFIX_PART);
                setChordLineRatio(DEFAULT_CHORD_LINE_RATIO);
                setParenAnnotationPattern(DEFAULT_PAREN_ANNOTATION_PATTERN);
                setUseTonalFallback(DEFAULT_USE_TONAL_FALLBACK);
                setChordRecoMessage("已恢复默认并清除本地覆盖。");
              }}
              className="cs-btn cs-btn-secondary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              恢复默认
            </button>
          </div>
        </section>
        <section className="mb-6 border-b border-[var(--hair)] pb-6">
          <h3 className="mb-2 text-sm font-semibold text-[var(--ink)]">
            抓取引擎 API Token
          </h3>
          <p className="mb-2 text-xs text-[var(--muted)]">
            API 模式会使用此 Token 调用抓取服务（如 scrape.do）。保存后立即生效。
          </p>
          <label className="mb-2 block text-xs text-[var(--muted)]">
            Token
            <input
              type="password"
              value={fetchApiToken}
              onChange={(e) => setFetchApiToken(e.target.value)}
              spellCheck={false}
              placeholder="输入抓取 API Token"
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                writeFetchApiToken(fetchApiToken);
              }}
              className="cs-btn cs-btn-primary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              保存 Token
            </button>
            <button
              type="button"
              onClick={() => {
                setFetchApiToken("");
                writeFetchApiToken("");
              }}
              className="cs-btn cs-btn-secondary h-auto rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              清空 Token
            </button>
          </div>
        </section>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="cs-btn cs-btn-secondary h-auto rounded-xl px-4 py-2 text-sm font-medium transition"
          >
            导出备份
          </button>
          <label className="cs-btn cs-btn-secondary h-auto cursor-pointer rounded-xl px-4 py-2 text-center text-sm font-medium transition">
            导入备份
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void importJson(f);
              }}
            />
          </label>
        </div>
      </div>
      <PromptConfirmModal
        open={importConfirmOpen}
        mode="confirm"
        title="导入备份并覆盖本地曲库"
        description="该操作会替换当前全部歌曲与文件夹。请先确认你已经完成导出备份。"
        confirmText="确认覆盖导入"
        destructive
        onCancel={() => {
          setImportConfirmOpen(false);
          setPendingImportData(null);
        }}
        onConfirm={() => {
          if (pendingImportData) {
            replaceAll(pendingImportData);
            setOpen(false);
          }
          setImportConfirmOpen(false);
          setPendingImportData(null);
        }}
      />
    </div>
  );
}
