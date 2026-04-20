"use client";

import { useMemo } from "react";
import { parseSongChordly } from "@/lib/parser/parseChordly";
import { useStudioStore } from "@/store/useStudioStore";
import { ChordLineView } from "@/components/chord-studio/ChordLineView";
import { SectionHeadingView } from "@/components/chord-studio/SectionHeadingView";
import { defaultStyleConfig } from "@/lib/types";

export function ImportModal() {
  const open = useStudioStore((s) => s.importOpen);
  const draft = useStudioStore((s) => s.importDraft);
  const setOpen = useStudioStore((s) => s.setImportOpen);
  const setDraft = useStudioStore((s) => s.setImportDraft);
  const addSongFromPaste = useStudioStore((s) => s.addSongFromPaste);

  const preview = useMemo(() => {
    if (!draft.trim()) return null;
    try {
      return parseSongChordly(draft, undefined, {
        implicitSongHeader: false,
      });
    } catch {
      return null;
    }
  }, [draft]);

  const style = defaultStyleConfig();

  if (!open) return null;

  return (
    <div
      className="chord-studio-no-print fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
    >
      <div className="cs-panel flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-[var(--surface)] shadow-2xl">
        <header className="flex items-center justify-between border-b border-[var(--hair)] px-5 py-4">
          <div>
            <h2 id="import-title" className="cs-font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
              导入歌谱
            </h2>
            <p className="text-sm text-[var(--muted)]">粘贴 UG 风格文本：段落标签、和弦行 + 歌词行</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cs-control h-auto rounded-lg px-3 py-1.5 text-sm text-[var(--muted)] transition hover:bg-stone-200/80 hover:text-[var(--ink)]"
          >
            关闭
          </button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-0 md:grid-cols-2">
          <div className="flex min-h-[280px] flex-col border-b border-[var(--hair)] p-4 md:border-b-0 md:border-r">
            <label className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              粘贴文本
            </label>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-h-[220px] flex-1 resize-none rounded-xl border border-stone-200/90 bg-white/70 p-3 font-mono text-[14px] leading-[1.6] whitespace-pre text-stone-800 shadow-inner outline-none ring-0 focus:border-amber-600/50"
              placeholder="[Intro]&#10;Am    G&#10;Hello world"
              spellCheck={false}
            />
          </div>
          <div className="min-h-[280px] overflow-auto p-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              实时预览
            </p>
            {!preview ? (
              <p className="text-sm text-[var(--muted)]">在左侧粘贴内容以预览解析结果。</p>
            ) : (
              <div className="animate-rise min-w-0 rounded-xl border border-dashed border-stone-300/80 bg-white p-5 shadow-sm dark:border-stone-600 dark:bg-[var(--paper)]">
                <div className="mb-4 border-b border-[var(--hair)] pb-3">
                  <p className="cs-font-display text-2xl font-semibold text-[var(--ink)]">
                    {preview.title}
                  </p>
                  <p className="text-sm text-[var(--muted)]">{preview.artist || "未知艺人"}</p>
                  {preview.key ? (
                    <p className="text-xs text-[var(--accent)]">调式：{preview.key}</p>
                  ) : null}
                </div>
                {preview.sections.map((sec) => (
                  <section key={sec.id} className="mb-5">
                    <SectionHeadingView label={sec.label} style={style} />
                    <div className="flex flex-col gap-[0.4em]">
                      {sec.lines.map((line, i) => (
                        <ChordLineView key={i} line={line} style={style} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-[var(--hair)] px-5 py-4">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cs-control h-auto rounded-xl px-4 py-2 text-sm text-[var(--muted)] hover:bg-stone-200/70"
          >
            取消
          </button>
          <button
            type="button"
            disabled={!draft.trim()}
            onClick={() => addSongFromPaste()}
            className="cs-control h-auto rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-medium text-white shadow-md transition hover:bg-[var(--accent-dim)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            导入并编辑
          </button>
        </footer>
      </div>
    </div>
  );
}
