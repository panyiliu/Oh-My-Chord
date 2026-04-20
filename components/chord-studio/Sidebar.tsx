"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { SidebarLayoutControl } from "@/components/chord-studio/SidebarLayoutControl";
import {
  readSidebarLayout,
  writeSidebarLayout,
  type SidebarLayout,
} from "@/lib/uiPrefs";
import {
  selectFilteredSongs,
  useStudioStore,
} from "@/store/useStudioStore";
import { PromptConfirmModal } from "@/components/chord-studio/PromptConfirmModal";

function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="M10 4v12" />
      <path d="M4 10h12" />
    </svg>
  );
}

function ImportIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="M10 3.2v8.4m0 0 3.2-3.2M10 11.6 6.8 8.4" />
      <path d="M3.6 14.2v1.6a1 1 0 0 0 1 1h10.8a1 1 0 0 0 1-1v-1.6" />
    </svg>
  );
}

function LibraryIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="M4.2 5.2h11.6v11.2H4.2z" />
      <path d="M7 3.2h9.8v11.2" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="m10 3.4 2.1 4.3 4.8.7-3.5 3.4.8 4.8-4.2-2.2-4.2 2.2.8-4.8-3.5-3.4 4.8-.7z" />
      <path d="m10 3.4 2.1 4.3 4.8.7" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="M2.8 6.2h5l1.4 1.6h8v7.8a1 1 0 0 1-1 1H3.8a1 1 0 0 1-1-1z" />
      <path d="M2.8 8h14.4" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="m10 4 1.3.3.8 1.2 1.6.4 1.1-.8 1 1-1 1.1.4 1.6 1.2.8.3 1.3-.3 1.3-1.2.8-.4 1.6 1 1.1-1 1-1.1-.8-1.6.4-.8 1.2L10 16l-1.3-.3-.8-1.2-1.6-.4-1.1.8-1-1 1-1.1-.4-1.6-1.2-.8L4 10l.3-1.3 1.2-.8.4-1.6-1-1.1 1-1 1.1.8 1.6-.4.8-1.2z" />
      <path d="M10 7.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="M6.2 6.8v9.4a1 1 0 0 0 1 1h5.6a1 1 0 0 0 1-1V6.8" />
      <path d="M5 6.8h10" />
      <path d="M7.4 6.8V4.8a1 1 0 0 1 1-1h3.2a1 1 0 0 1 1 1v2" />
      <path d="M8.2 9.2v6M11.8 9.2v6" />
    </svg>
  );
}

export function Sidebar() {
  const playlists = useStudioStore((s) => s.playlists);
  const selected = useStudioStore((s) => s.selectedPlaylistId);
  const setSelected = useStudioStore((s) => s.setSelectedPlaylist);
  const addPlaylist = useStudioStore((s) => s.addPlaylist);
  const openEditor = useStudioStore((s) => s.openEditor);
  const newEmptySong = useStudioStore((s) => s.newEmptySong);
  const browseMode = useStudioStore((s) => s.browseMode);
  const setBrowseMode = useStudioStore((s) => s.setBrowseMode);
  const closeEditor = useStudioStore((s) => s.closeEditor);
  const setImportOpen = useStudioStore((s) => s.setImportOpen);
  const deleteSong = useStudioStore((s) => s.deleteSong);
  const songs = useStudioStore(useShallow(selectFilteredSongs));
  const allSongs = useStudioStore((s) => s.songs);
  const editingSongId = useStudioStore((s) => s.editingSongId);

  const [newPlOpen, setNewPlOpen] = useState(false);
  const [newPlName, setNewPlName] = useState("");
  const [layout, setLayout] = useState<SidebarLayout>("expanded");
  const [hoverExpanded, setHoverExpanded] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDeleteSongId, setPendingDeleteSongId] = useState<string | null>(
    null,
  );
  const [pendingDeleteSongTitle, setPendingDeleteSongTitle] = useState("");

  useEffect(() => {
    setLayout(readSidebarLayout());
  }, []);

  useEffect(() => {
    const sync = () => setLayout(readSidebarLayout());
    window.addEventListener("chordly-sidebar-layout", sync);
    return () => window.removeEventListener("chordly-sidebar-layout", sync);
  }, []);

  const collapsed =
    layout === "collapsed" || (layout === "hover" && !hoverExpanded);

  const setLayoutPersist = (v: SidebarLayout) => {
    setLayout(v);
    writeSidebarLayout(v);
  };

  const playlistSongs = useMemo(() => {
    if (selected === "all") return [];
    return allSongs.filter((s) => s.folderId === selected);
  }, [selected, allSongs]);

  const navBtn = (
    active: boolean,
    onClick: () => void,
    label: string,
    icon: ReactNode,
  ) => (
    <button
      type="button"
      title={label}
      onClick={onClick}
      className={`cs-btn cs-btn-ghost cs-sidebar-btn cs-sidebar-nav-btn mb-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
        active
          ? "cs-sidebar-nav-btn-active"
          : "text-[var(--ink)]"
      } ${collapsed ? "justify-center px-2" : ""}`}
    >
      <span className="cs-sidebar-icon-wrap cs-icon-slot" aria-hidden>
        {icon}
      </span>
      {collapsed ? null : <span className="cs-sidebar-text truncate">{label}</span>}
    </button>
  );

  return (
    <aside
      onMouseEnter={() => {
        if (layout !== "hover") return;
        setHoverExpanded(true);
      }}
      onMouseLeave={() => {
        if (layout !== "hover") return;
        setHoverExpanded(false);
      }}
      data-collapsed={collapsed ? "1" : "0"}
      data-layout={layout}
      className={`chord-studio-no-print flex shrink-0 flex-col border-r border-[var(--hair)] bg-[color-mix(in_oklab,var(--surface)_92%,transparent)] transition-[width] duration-300 ease-out ${
        collapsed ? "w-[56px]" : "w-[260px]"
      }`}
    >
      <nav className="flex flex-1 flex-col overflow-y-auto p-2">
        <p className="cs-font-display cs-sidebar-brand mb-2 px-2 text-sm font-semibold tracking-wide text-[var(--ink)]/80">
          Oh My Chord
        </p>
        <button
          type="button"
          title="新歌"
          onClick={() => newEmptySong()}
          className={`cs-btn cs-btn-primary cs-sidebar-btn mb-2 flex w-full items-center gap-2 rounded-xl text-sm font-medium transition ${
            collapsed ? "justify-center px-2" : ""
          }`}
        >
          <span className="cs-icon-slot" aria-hidden>
            <PlusIcon />
          </span>
          {collapsed ? null : <span className="cs-sidebar-text">新歌</span>}
        </button>
        <button
          type="button"
          title="导入歌谱"
          onClick={() => setImportOpen(true)}
          className={`cs-btn cs-btn-secondary cs-sidebar-btn mb-2 flex w-full items-center gap-2 rounded-xl text-sm font-medium transition ${
            collapsed ? "justify-center px-2" : ""
          }`}
        >
          <span className="cs-icon-slot" aria-hidden>
            <ImportIcon />
          </span>
          {collapsed ? null : <span className="cs-sidebar-text truncate">导入歌谱</span>}
        </button>
        {navBtn(
          browseMode === "library" && selected === "all",
          () => {
            if (useStudioStore.getState().editingSongId) closeEditor();
            setBrowseMode("library");
            setSelected("all");
          },
          "曲库",
          <LibraryIcon />,
        )}
        {navBtn(
          browseMode === "favorites",
          () => {
            if (useStudioStore.getState().editingSongId) closeEditor();
            setBrowseMode("favorites");
          },
          "收藏",
          <StarIcon />,
        )}

        <div className="cs-sidebar-fold my-3 border-t border-[var(--hair)] pt-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                文件夹
              </span>
              <button
                type="button"
                onClick={() => setNewPlOpen((v) => !v)}
                className="cs-btn cs-btn-ghost rounded-lg px-2 py-0.5 text-xs font-medium text-[var(--accent)] transition"
              >
                新建
              </button>
            </div>
            {newPlOpen ? (
              <form
                className="mb-2 flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newPlName.trim()) {
                    addPlaylist(newPlName.trim());
                    setNewPlName("");
                    setNewPlOpen(false);
                  }
                }}
              >
                <input
                  value={newPlName}
                  onChange={(e) => setNewPlName(e.target.value)}
                  placeholder="名称"
                  className="cs-control min-w-0 flex-1 text-xs"
                />
                <button
                  type="submit"
                  className="cs-btn cs-btn-primary shrink-0 rounded-lg px-3 py-2 text-xs text-white"
                >
                  OK
                </button>
              </form>
            ) : null}
            <ul className="max-h-40 space-y-1 overflow-y-auto">
              {playlists.map((pl) => (
                <li key={pl.id}>
                  <button
                    type="button"
                    title={pl.name}
                    onClick={() => {
                      setBrowseMode("library");
                      setSelected(pl.id);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition ${
                      selected === pl.id && browseMode === "library"
                        ? "bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)]"
                        : "text-[var(--ink)] hover:bg-[var(--sidebar-hover)]"
                    }`}
                  >
                    <span className="truncate">{pl.name}</span>
                    <span className="shrink-0 text-[var(--muted)]">
                      {allSongs.filter((s) => s.folderId === pl.id).length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

        {collapsed ? (
          <div className="mt-2 flex flex-col gap-1 border-t border-[var(--hair)] pt-2">
            {playlists.slice(0, 5).map((pl) => (
              <button
                key={pl.id}
                type="button"
                title={pl.name}
                onClick={() => {
                  setBrowseMode("library");
                  setSelected(pl.id);
                }}
                className={`cs-sidebar-btn rounded-lg py-1.5 text-center text-xs ${
                  selected === pl.id ? "bg-[var(--sidebar-active-bg)]" : ""
                }`}
              >
                <span className="cs-sidebar-icon-wrap cs-icon-slot mx-auto" aria-hidden>
                  <FolderIcon />
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {selected !== "all" && browseMode === "library" && !collapsed ? (
          <div className="mt-2 border-t border-[var(--hair)] pt-2">
            <p className="mb-1 px-1 text-xs text-[var(--muted)]">文件夹内</p>
            <ul className="max-h-32 space-y-0.5 overflow-y-auto text-xs">
              {playlistSongs.length === 0 ? (
                <li className="px-1 text-[var(--muted)]">空</li>
              ) : (
                playlistSongs.map((s) => (
                  <li key={s.id}>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditor(s.id)}
                        className="min-w-0 flex-1 truncate rounded px-1 py-0.5 text-left hover:bg-stone-200/70"
                      >
                        {s.title}
                      </button>
                      <button
                        type="button"
                        title="删除歌曲"
                        aria-label="删除歌曲"
                        className="cs-btn cs-btn-ghost h-auto rounded px-2 py-1 text-[var(--muted)]"
                        onClick={() => {
                          setPendingDeleteSongId(s.id);
                          setPendingDeleteSongTitle(s.title || "未命名");
                          setDeleteConfirmOpen(true);
                        }}
                      >
                        <span className="cs-icon-slot" aria-hidden>
                          <TrashIcon />
                        </span>
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : null}
      </nav>

      <div className="mt-auto border-t border-[var(--hair)] p-2">
        <SidebarLayoutControl
          layout={layout}
          collapsed={collapsed}
          onChange={setLayoutPersist}
        />
        <p className="cs-sidebar-fold text-xs text-[var(--muted)]">共 {songs.length} 首</p>
      </div>
      <PromptConfirmModal
        open={deleteConfirmOpen}
        mode="confirm"
        title="删除歌曲"
        description={`确认删除「${pendingDeleteSongTitle}」？该操作不可撤销。`}
        confirmText="删除"
        destructive
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setPendingDeleteSongId(null);
          setPendingDeleteSongTitle("");
        }}
        onConfirm={() => {
          const id = pendingDeleteSongId;
          if (id) {
            if (editingSongId === id) closeEditor();
            deleteSong(id);
          }
          setDeleteConfirmOpen(false);
          setPendingDeleteSongId(null);
          setPendingDeleteSongTitle("");
        }}
      />
    </aside>
  );
}
