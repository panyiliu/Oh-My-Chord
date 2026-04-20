"use client";

import { useEffect, useMemo } from "react";
import { debounce } from "@/lib/debounce";
import { loadDb } from "@/lib/storage/chordDb";
import { persistFromStore, useStudioStore } from "@/store/useStudioStore";
import { Sidebar } from "@/components/chord-studio/Sidebar";
import { SongTable } from "@/components/chord-studio/SongTable";
import { ImportModal } from "@/components/chord-studio/ImportModal";
import { SongEditorShell } from "@/components/chord-studio/SongEditorShell";
import { ThemeRoot } from "@/components/chord-studio/ThemeRoot";
import { SettingsModal } from "@/components/chord-studio/SettingsModal";

export function ChordStudioApp() {
  const loaded = useStudioStore((s) => s.loaded);
  const editingSongId = useStudioStore((s) => s.editingSongId);

  const save = useMemo(
    () =>
      debounce(() => {
        persistFromStore().catch(() => {
          /* persistFromStore 已写入 persistUi；避免未处理的 rejection */
        });
      }, 800),
    [],
  );

  useEffect(() => {
    void loadDb()
      .then((d) => {
        useStudioStore.getState().hydrate(d);
      })
      .catch(() => {
        useStudioStore.getState().hydrate({ songs: [], playlists: [] });
      });
  }, []);

  useEffect(() => {
    return useStudioStore.subscribe((state, prevState) => {
      if (!state.loaded) return;
      // persistUi 等变更不应再次触发落盘，否则会 pending→saved→subscribe 循环闪动
      if (state.songs === prevState.songs && state.playlists === prevState.playlists)
        return;
      save();
    });
  }, [save]);

  if (!loaded) {
    return (
      <div className="cs-font-display flex min-h-[100dvh] items-center justify-center bg-[var(--paper)] text-lg text-[var(--muted)]">
        载入曲库…
      </div>
    );
  }

  return (
    <ThemeRoot>
      <div className="chord-studio-app flex h-dvh max-h-dvh min-h-0 overflow-hidden bg-[var(--paper)] text-[var(--ink)]">
        <div className="animate-rise flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <Sidebar />
          <main className="cs-split-shell flex-col">
            {editingSongId ? (
              <SongEditorShell songId={editingSongId} />
            ) : (
              <SongTable />
            )}
          </main>
        </div>
        <ImportModal />
        <SettingsModal />
      </div>
    </ThemeRoot>
  );
}
