"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { readTheme, writeTheme, type AppTheme } from "@/lib/uiPrefs";
import { FloatingPanel } from "@/components/ui/FloatingPanel";
import {
  selectFilteredSongs,
  useStudioStore,
} from "@/store/useStudioStore";
import { PromptConfirmModal } from "@/components/chord-studio/PromptConfirmModal";

function fmtTime(ts: number) {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return "—";
  }
}

function fmtDate(ts: number) {
  try {
    return new Date(ts).toLocaleDateString();
  } catch {
    return "—";
  }
}

function ThemeIcon({ mode }: { mode: AppTheme }) {
  if (mode === "dark") {
    return (
      <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
        <path
          d="M12.8 2.8a6.8 6.8 0 1 0 4.4 12.4A6.2 6.2 0 0 1 12.8 2.8z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.8 2.8a6.2 6.2 0 0 0 4.4 12.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (mode === "system") {
    return (
      <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
        <rect
          x="3.2"
          y="4.4"
          width="13.6"
          height="9.4"
          rx="1.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M7 16h6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M10 13.8V16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M10 2.4v2.2m0 10.8v2.2M2.4 10h2.2m10.8 0h2.2M4.2 4.2l1.6 1.6m8.4 8.4 1.6 1.6M15.8 4.2l-1.6 1.6M5.8 14.2l-1.6 1.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 6.2a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M4.2 6.2h11.6M4.2 13.8h11.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.2 6.2a1.4 1.4 0 1 1 0 0zm5.6 7.6a1.4 1.4 0 1 1 0 0z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M10 4.2v11.6M4.2 10h11.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function sortIndicator(active: boolean, dir: "asc" | "desc") {
  if (!active) return "↕";
  return dir === "asc" ? "▲" : "▼";
}

const MENU_GAP = 8;
const VIEW_MARGIN = 8;
const MENU_W_EST = 156;
const MENU_H_EST = 120;

export function SongTable() {
  const songs = useStudioStore(useShallow(selectFilteredSongs));
  const allSongs = useStudioStore((s) => s.songs);
  const sortKey = useStudioStore((s) => s.sortKey);
  const sortDir = useStudioStore((s) => s.sortDir);
  const setSort = useStudioStore((s) => s.setSort);
  const search = useStudioStore((s) => s.search);
  const setSearch = useStudioStore((s) => s.setSearch);
  const setSettingsOpen = useStudioStore((s) => s.setSettingsOpen);
  const openEditor = useStudioStore((s) => s.openEditor);
  const deleteSong = useStudioStore((s) => s.deleteSong);
  const playlists = useStudioStore((s) => s.playlists);
  const moveScoreToFolder = useStudioStore((s) => s.moveScoreToFolder);
  const toggleFavorite = useStudioStore((s) => s.toggleFavorite);
  const copySongToFolder = useStudioStore((s) => s.copySongToFolder);
  const addPlaylist = useStudioStore((s) => s.addPlaylist);
  const renamePlaylist = useStudioStore((s) => s.renamePlaylist);
  const deletePlaylist = useStudioStore((s) => s.deletePlaylist);
  const selectedPlaylistId = useStudioStore((s) => s.selectedPlaylistId);
  const setSelectedPlaylist = useStudioStore((s) => s.setSelectedPlaylist);
  const setBrowseMode = useStudioStore((s) => s.setBrowseMode);

  const [themeLabel, setThemeLabel] = useState<AppTheme>("system");
  const [menuSongId, setMenuSongId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({
    left: 0,
    top: 0,
  });
  const [folderMenuId, setFolderMenuId] = useState<string | null>(null);
  const [pickerSongId, setPickerSongId] = useState<string | null>(null);
  const [copyPickerSongId, setCopyPickerSongId] = useState<string | null>(null);
  const [pickerAnchor, setPickerAnchor] = useState<HTMLElement | null>(null);
  const [copyPickerAnchor, setCopyPickerAnchor] = useState<HTMLElement | null>(
    null,
  );
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptTitle, setPromptTitle] = useState("");
  const [promptValue, setPromptValue] = useState("");
  const [promptPlaceholder, setPromptPlaceholder] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmDescription, setConfirmDescription] = useState("");
  const promptActionRef = useRef<((value: string) => void) | null>(null);
  const confirmActionRef = useRef<(() => void) | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setThemeLabel(readTheme());
  }, []);

  const cycleTheme = () => {
    const cur = readTheme();
    const next: AppTheme =
      cur === "system" ? "light" : cur === "light" ? "dark" : "system";
    writeTheme(next);
    setThemeLabel(next);
    window.dispatchEvent(new Event("chordly-theme-change"));
  };

  const clampMenuPosition = (
    trigger: DOMRect,
    panelW: number,
    panelH: number,
  ): { left: number; top: number } => {
    let left = trigger.right - panelW;
    const maxLeft = window.innerWidth - panelW - VIEW_MARGIN;
    if (left > maxLeft) left = Math.max(VIEW_MARGIN, maxLeft);
    if (left < VIEW_MARGIN) left = VIEW_MARGIN;

    let top = trigger.bottom + MENU_GAP;
    const overflowBottom = top + panelH > window.innerHeight - VIEW_MARGIN;
    if (overflowBottom) {
      top = trigger.top - MENU_GAP - panelH;
    }
    const maxTop = window.innerHeight - panelH - VIEW_MARGIN;
    if (top > maxTop) top = Math.max(VIEW_MARGIN, maxTop);
    if (top < VIEW_MARGIN) top = VIEW_MARGIN;
    return { left, top };
  };

  const repositionMenu = () => {
    if (!menuAnchor) return;
    const tr = menuAnchor.getBoundingClientRect();
    const pw = menuRef.current?.offsetWidth ?? MENU_W_EST;
    const ph = menuRef.current?.offsetHeight ?? MENU_H_EST;
    setMenuPos(clampMenuPosition(tr, pw, ph));
  };

  useLayoutEffect(() => {
    if (!menuSongId) return;
    repositionMenu();
    const id = requestAnimationFrame(() => repositionMenu());
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuSongId]);

  useEffect(() => {
    if (!menuSongId) return;
    const onResize = () => repositionMenu();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuSongId, menuAnchor]);

  useEffect(() => {
    if (!menuSongId) return;
    const onPointerDown = (e: PointerEvent) => {
      const node = e.target as Node;
      if (menuRef.current?.contains(node)) return;
      if (menuAnchor?.contains(node)) return;
      setMenuSongId(null);
      setMenuAnchor(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuSongId(null);
        setMenuAnchor(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuSongId, menuAnchor]);

  const openPrompt = (
    title: string,
    initialValue: string,
    onConfirm: (value: string) => void,
    placeholder = "",
  ) => {
    setPromptTitle(title);
    setPromptValue(initialValue);
    setPromptPlaceholder(placeholder);
    promptActionRef.current = onConfirm;
    setPromptOpen(true);
  };

  const openConfirm = (
    title: string,
    description: string,
    onConfirm: () => void,
  ) => {
    setConfirmTitle(title);
    setConfirmDescription(description);
    confirmActionRef.current = onConfirm;
    setConfirmOpen(true);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="cs-toolbar justify-between px-4 py-3">
        <div>
          <h1 className="cs-font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
            Oh My Chord
          </h1>
          <p className="text-sm text-[var(--muted)]">本地曲库 · 自动保存</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`主题：${themeLabel}`}
            title={`主题：${themeLabel}`}
            className="cs-btn cs-btn-primary cs-btn-icon rounded-xl px-3 py-2 text-sm font-medium shadow transition"
          >
            <ThemeIcon mode={themeLabel} />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="设置"
            title="设置"
            className="cs-btn cs-btn-primary cs-btn-icon rounded-xl px-3 py-2 text-sm font-medium shadow transition"
          >
            <SettingsIcon />
          </button>
        </div>
      </header>

      <div className="border-b border-[var(--hair)] px-4 py-3">
        <label className="sr-only" htmlFor="lib-search">
          搜索
        </label>
        <input
          id="lib-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="歌名、艺人或正文…"
          className="cs-control mb-3 w-full max-w-xl text-sm shadow-inner outline-none ring-amber-600/25 focus:ring-2"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <section className="mb-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--muted)]">
              文件夹
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {playlists.map((pl) => (
              <div
                key={pl.id}
                className={`cs-card relative flex items-center gap-1 rounded-xl px-3 py-2 text-sm transition hover:shadow-sm ${
                  selectedPlaylistId === pl.id
                    ? "border-amber-600 bg-amber-50/80"
                    : "border-stone-200 bg-white/70"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setBrowseMode("library");
                    setSelectedPlaylist(pl.id);
                  }}
                  className="text-left font-medium text-stone-900"
                >
                  {pl.name}
                  <span className="ml-2 text-xs text-[var(--muted)]">
                    {allSongs.filter((s) => s.folderId === pl.id).length}
                  </span>
                </button>
                <button
                  type="button"
                  className="rounded px-1 text-stone-500 transition hover:bg-stone-200/80"
                  aria-label="文件夹菜单"
                  onClick={() =>
                    setFolderMenuId((x) => (x === pl.id ? null : pl.id))
                  }
                >
                  ⋮
                </button>
                {folderMenuId === pl.id ? (
                  <div className="absolute right-0 top-full z-10 mt-1 min-w-[120px] rounded-lg border border-stone-200 bg-white py-1 text-xs shadow-lg">
                    <button
                      type="button"
                      className="cs-btn cs-btn-ghost block h-auto w-full rounded-none px-3 py-1.5 text-left"
                      onClick={() => {
                        openPrompt("重命名文件夹", pl.name, (v) => {
                          const n = v.trim();
                          if (n) renamePlaylist(pl.id, n);
                        });
                        setFolderMenuId(null);
                      }}
                    >
                      重命名
                    </button>
                    <button
                      type="button"
                      className="cs-btn cs-btn-ghost block h-auto w-full rounded-none px-3 py-1.5 text-left text-red-700 hover:bg-red-50"
                      onClick={() => {
                        openConfirm(
                          "删除文件夹",
                          `确认删除文件夹「${pl.name}」？歌曲本身不会删除。`,
                          () => deletePlaylist(pl.id),
                        );
                        setFolderMenuId(null);
                      }}
                    >
                      删除
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
            <button
              type="button"
              title="新建文件夹"
              aria-label="新建文件夹"
              onClick={() => {
                openPrompt(
                  "新文件夹名称",
                  "",
                  (v) => {
                    const n = v.trim();
                    if (n) addPlaylist(n);
                  },
                  "例如：练习曲",
                );
              }}
              className="cs-card cs-btn cs-btn-secondary flex h-[42px] items-center justify-center rounded-xl px-3 py-2 text-sm"
            >
              <PlusIcon />
            </button>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-[var(--muted)]">
            歌曲
          </h2>
          <div className="cs-card overflow-hidden rounded-2xl bg-white/60 shadow-sm">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-stone-100/80 text-stone-600">
                <tr>
                  <th className="w-10 px-2 py-3" />
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => setSort("title")}
                      className="inline-flex items-center gap-1 font-medium text-stone-700 hover:underline"
                      title="按标题排序"
                    >
                      标题
                      <span className="text-[10px] opacity-80" aria-hidden>
                        {sortIndicator(sortKey === "title", sortDir)}
                      </span>
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => setSort("folder")}
                      className="inline-flex items-center gap-1 font-medium text-stone-700 hover:underline"
                      title="按文件夹排序"
                    >
                      所在文件夹
                      <span className="text-[10px] opacity-80" aria-hidden>
                        {sortIndicator(sortKey === "folder", sortDir)}
                      </span>
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => setSort("createdAt")}
                      className="inline-flex items-center gap-1 font-medium text-stone-700 hover:underline"
                      title="按创建时间排序"
                    >
                      创建时间
                      <span className="text-[10px] opacity-80" aria-hidden>
                        {sortIndicator(sortKey === "createdAt", sortDir)}
                      </span>
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => setSort("updatedAt")}
                      className="inline-flex items-center gap-1 font-medium text-stone-700 hover:underline"
                      title="按最后编辑排序"
                    >
                      最后编辑
                      <span className="text-[10px] opacity-80" aria-hidden>
                        {sortIndicator(sortKey === "updatedAt", sortDir)}
                      </span>
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {songs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-[var(--muted)]"
                    >
                      暂无歌曲。使用侧栏「新歌」或「导入歌谱」。
                    </td>
                  </tr>
                ) : (
                  songs.map((song) => (
                    <tr
                      key={song.id}
                      className="border-t border-[var(--hair)] transition hover:bg-amber-50/40"
                    >
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          title={song.favorite ? "取消收藏" : "收藏"}
                          onClick={() => toggleFavorite(song.id)}
                          className="text-lg transition hover:scale-110"
                        >
                          {song.favorite ? "⭐" : "☆"}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => openEditor(song.id)}
                          className="text-left font-medium text-stone-900 underline-offset-4 hover:underline"
                        >
                          {song.title}
                        </button>
                        <div className="text-xs text-[var(--muted)]">
                          {song.artist || "—"}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-stone-600">
                        {playlists.find((pl) => pl.id === song.folderId)?.name ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-stone-600">
                        {fmtDate(song.createdAt ?? song.updatedAt)}
                      </td>
                      <td className="px-3 py-2 text-stone-600">
                        {fmtTime(song.updatedAt)}
                      </td>
                      <td className="relative px-3 py-2 text-right">
                        <button
                          type="button"
                          className="cs-btn cs-btn-ghost h-auto rounded px-2 py-1 text-stone-600 transition"
                          aria-label="更多"
                          onClick={(e) => {
                            const el = e.currentTarget as HTMLElement;
                            setMenuAnchor(el);
                            setMenuSongId((x) => (x === song.id ? null : song.id));
                          }}
                        >
                          ⋮
                        </button>
                        {menuSongId === song.id
                          ? createPortal(
                              <div
                                ref={menuRef}
                                className="min-w-[120px] rounded-lg border border-stone-200 bg-white py-1 text-left text-xs shadow-lg"
                                style={{
                                  position: "fixed",
                                  left: menuPos.left,
                                  top: menuPos.top,
                                  zIndex: 80,
                                }}
                              >
                                <button
                                  type="button"
                                  className="cs-btn cs-btn-ghost block h-auto w-full rounded-none px-3 py-1.5 text-left"
                                  onClick={() => {
                                    setPickerAnchor(menuAnchor);
                                    setPickerSongId(song.id);
                                    setCopyPickerSongId(null);
                                    setCopyPickerAnchor(null);
                                    setMenuSongId(null);
                                    setMenuAnchor(null);
                                  }}
                                >
                                  移动到
                                </button>
                                <button
                                  type="button"
                                  className="cs-btn cs-btn-ghost block h-auto w-full rounded-none px-3 py-1.5 text-left"
                                  onClick={() => {
                                    setCopyPickerAnchor(menuAnchor);
                                    setCopyPickerSongId(song.id);
                                    setPickerSongId(null);
                                    setPickerAnchor(null);
                                    setMenuSongId(null);
                                    setMenuAnchor(null);
                                  }}
                                >
                                  复制到
                                </button>
                                <button
                                  type="button"
                                  className="cs-btn cs-btn-ghost block h-auto w-full rounded-none px-3 py-1.5 text-left text-red-700 hover:bg-red-50"
                                  onClick={() => {
                                    openConfirm(
                                      "删除歌曲",
                                      `确认删除「${song.title}」？该操作不可撤销。`,
                                      () => deleteSong(song.id),
                                    );
                                    setMenuSongId(null);
                                    setMenuAnchor(null);
                                  }}
                                >
                                  删除
                                </button>
                              </div>,
                              document.body,
                            )
                          : null}
                        <FloatingPanel
                          open={pickerSongId === song.id}
                          onOpenChange={(open) => {
                            if (!open) {
                              setPickerSongId(null);
                              setPickerAnchor(null);
                            }
                          }}
                          reference={pickerAnchor}
                          className="w-48 rounded-lg border border-stone-200 bg-white p-2 text-left text-xs shadow-lg"
                        >
                          <p className="mb-1 font-medium text-stone-700">
                            选择目标文件夹
                          </p>
                          <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
                            <label className="cs-btn cs-btn-secondary flex w-full cursor-pointer items-center justify-start gap-2 rounded-lg px-2 py-1.5 text-left">
                              <input
                                type="radio"
                                checked={!song.folderId}
                                onChange={() => moveScoreToFolder(song.id, null)}
                              />
                              <span className="truncate">不放入任何文件夹</span>
                            </label>
                            {playlists.length === 0 ? (
                              <p className="text-[var(--muted)]">暂无文件夹</p>
                            ) : (
                              playlists.map((pl) => {
                                const checked = song.folderId === pl.id;
                                return (
                                  <label
                                    key={pl.id}
                                    className="cs-btn cs-btn-secondary flex w-full cursor-pointer items-center justify-start gap-2 rounded-lg px-2 py-1.5 text-left"
                                  >
                                    <input
                                      type="radio"
                                      checked={checked}
                                      onChange={() => moveScoreToFolder(song.id, pl.id)}
                                    />
                                    <span className="truncate">{pl.name}</span>
                                  </label>
                                );
                              })
                            )}
                          </div>
                        </FloatingPanel>
                        <FloatingPanel
                          open={copyPickerSongId === song.id}
                          onOpenChange={(open) => {
                            if (!open) {
                              setCopyPickerSongId(null);
                              setCopyPickerAnchor(null);
                            }
                          }}
                          reference={copyPickerAnchor}
                          className="w-48 rounded-lg border border-stone-200 bg-white p-2 text-left text-xs shadow-lg"
                        >
                          <p className="mb-1 font-medium text-stone-700">
                            复制到目标文件夹
                          </p>
                          <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
                            {playlists.length === 0 ? (
                              <p className="text-[var(--muted)]">暂无文件夹</p>
                            ) : (
                              playlists.map((pl) => (
                                <button
                                  key={pl.id}
                                  type="button"
                                  className="cs-btn cs-btn-secondary block h-auto w-full rounded-lg px-2 py-1.5 text-left"
                                  onClick={() => {
                                    copySongToFolder(song.id, pl.id);
                                    setCopyPickerSongId(null);
                                    setCopyPickerAnchor(null);
                                  }}
                                >
                                  {pl.name}
                                </button>
                              ))
                            )}
                          </div>
                        </FloatingPanel>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <PromptConfirmModal
        open={promptOpen}
        mode="prompt"
        title={promptTitle}
        value={promptValue}
        placeholder={promptPlaceholder}
        confirmText="确认"
        onValueChange={setPromptValue}
        onCancel={() => setPromptOpen(false)}
        onConfirm={() => {
          promptActionRef.current?.(promptValue);
          setPromptOpen(false);
        }}
      />
      <PromptConfirmModal
        open={confirmOpen}
        mode="confirm"
        title={confirmTitle}
        description={confirmDescription}
        confirmText="确认"
        destructive
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          confirmActionRef.current?.();
          setConfirmOpen(false);
        }}
      />
    </div>
  );
}
