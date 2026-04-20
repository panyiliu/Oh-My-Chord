"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Song } from "@/lib/types";
import { newId } from "@/lib/id";
import {
  deleteRawSectionBlockAt,
  duplicateRawSectionBlockAt,
  reorderRawSectionBlocksForDrag,
  rawBlockIndexForSyncedSection,
} from "@/lib/parser/rawSectionBlocks";
import { PromptConfirmModal } from "@/components/chord-studio/PromptConfirmModal";
import { useStudioStore } from "@/store/useStudioStore";

function patchSong(song: Song, recipe: (s: Song) => void): Song {
  let next: Song;
  try {
    next = structuredClone(song);
  } catch {
    next = JSON.parse(JSON.stringify(song)) as Song;
  }
  recipe(next);
  next.updatedAt = Date.now();
  return next;
}

function cloneSectionForDuplicate<T extends { id: string }>(sec: T): T {
  let copy: T;
  try {
    copy = structuredClone(sec);
  } catch {
    copy = JSON.parse(JSON.stringify(sec)) as T;
  }
  copy.id = newId();
  return copy;
}

function SortableSectionItem({
  id,
  label,
  menuOpen,
  onMenuButtonClick,
  onDuplicate,
  onDelete,
  canDelete,
  menuPanelRef,
  menuTriggerRef,
}: {
  id: string;
  label: string;
  menuOpen: boolean;
  onMenuButtonClick: (e: MouseEvent<HTMLButtonElement>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  canDelete: boolean;
  menuPanelRef: RefObject<HTMLDivElement | null>;
  menuTriggerRef: (el: HTMLButtonElement | null) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`cs-card flex items-center gap-2 rounded-xl bg-white/80 px-2 py-2 text-sm text-stone-800 shadow-sm ${
        isDragging ? "opacity-70 ring-2 ring-amber-400/60" : ""
      }`}
    >
      <button
        type="button"
        className="touch-manipulation cursor-grab rounded-lg px-1.5 py-1 text-stone-400 active:cursor-grabbing"
        aria-label="拖拽排序"
        {...attributes}
        {...listeners}
      >
        <span className="select-none">⋮⋮</span>
      </button>
      <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
      <div className="relative shrink-0">
        <button
          type="button"
          ref={menuTriggerRef}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label="段落菜单"
          onClick={onMenuButtonClick}
          className="touch-manipulation rounded-md px-2 py-1 text-stone-500 transition hover:bg-stone-200/80 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-stone-800/80 dark:hover:text-stone-100"
        >
          <span className="block select-none text-lg leading-none tracking-tighter">
            ⋮
          </span>
        </button>
        {menuOpen ? (
          <div
            ref={menuPanelRef}
            role="menu"
            className="absolute right-0 top-full z-10 mt-1 min-w-[7.5rem] rounded-lg border border-stone-200/90 bg-white py-1 text-left text-sm shadow-md dark:border-stone-600 dark:bg-stone-900"
          >
            <button
              type="button"
              role="menuitem"
              className="block w-full px-3 py-2 text-left text-stone-800 hover:bg-stone-100 dark:text-stone-100 dark:hover:bg-stone-800"
              onClick={onDuplicate}
            >
              复制
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!canDelete}
              title={!canDelete ? "至少保留一个段落" : undefined}
              className="block w-full px-3 py-2 text-left text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-950/40"
              onClick={onDelete}
            >
              删除
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

type SectionDnDListProps = {
  songId: string;
  /** 与左侧原始稿一致，用于拖拽后写回整串 raw */
  draftRaw: string;
  onDraftRawChange: (raw: string) => void;
};

export function SectionDnDList({
  songId,
  draftRaw,
  onDraftRawChange,
}: SectionDnDListProps) {
  const song = useStudioStore((s) => s.songs.find((x) => x.id === songId));
  const upsert = useStudioStore((s) => s.upsertSong);

  const [openMenuSectionId, setOpenMenuSectionId] = useState<string | null>(
    null,
  );
  const [listFlash, setListFlash] = useState<{
    message: string;
    kind: "copy" | "delete" | "error";
  } | null>(null);
  const [newSectionOpen, setNewSectionOpen] = useState(false);
  const [newSectionLabel, setNewSectionLabel] = useState("Bridge");

  const menuPanelRef = useRef<HTMLDivElement | null>(null);
  const menuTriggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    if (!openMenuSectionId) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuPanelRef.current?.contains(t)) return;
      if (menuTriggerRefs.current.get(openMenuSectionId)?.contains(t)) return;
      setOpenMenuSectionId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuSectionId(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openMenuSectionId]);

  useEffect(() => {
    if (!listFlash) return;
    const ms = listFlash.kind === "delete" ? 1400 : 2000;
    const id = window.setTimeout(() => setListFlash(null), ms);
    return () => window.clearTimeout(id);
  }, [listFlash]);

  const duplicateSectionAt = useCallback(
    (sectionIndex: number) => {
      if (!song) return;
      const n = song.sections.length;
      const rawIdx = rawBlockIndexForSyncedSection(draftRaw, n, sectionIndex);
      if (rawIdx === null) {
        setListFlash({ message: "无法复制：段落索引不同步", kind: "error" });
        return;
      }
      const nextRaw = duplicateRawSectionBlockAt(draftRaw, rawIdx);
      if (nextRaw === null) {
        setListFlash({ message: "无法复制：原始稿段落不可写", kind: "error" });
        return;
      }
      onDraftRawChange(nextRaw);
      upsert(
        patchSong(song, (d) => {
          const src = d.sections[sectionIndex];
          if (!src) return;
          d.sections.splice(sectionIndex + 1, 0, cloneSectionForDuplicate(src));
          d.rawText = nextRaw;
        }),
      );
      setListFlash({ message: "段落已复制", kind: "copy" });
      setOpenMenuSectionId(null);
    },
    [song, draftRaw, onDraftRawChange, upsert],
  );

  const deleteSectionAt = useCallback(
    (sectionIndex: number) => {
      if (!song) return;
      if (song.sections.length <= 1) return;
      const n = song.sections.length;
      const rawIdx = rawBlockIndexForSyncedSection(draftRaw, n, sectionIndex);
      if (rawIdx === null) {
        setListFlash({ message: "无法删除：段落索引不同步", kind: "error" });
        return;
      }
      const nextRaw = deleteRawSectionBlockAt(draftRaw, rawIdx);
      if (nextRaw === null) {
        setListFlash({ message: "无法删除：原始稿段落不可写", kind: "error" });
        return;
      }
      onDraftRawChange(nextRaw);
      upsert(
        patchSong(song, (d) => {
          d.sections.splice(sectionIndex, 1);
          d.rawText = nextRaw;
        }),
      );
      setListFlash({ message: "已删除", kind: "delete" });
      setOpenMenuSectionId(null);
    },
    [song, draftRaw, onDraftRawChange, upsert],
  );

  if (!song) return null;

  const sectionIds = song.sections.map((s) => s.id);

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = song.sections.findIndex((s) => s.id === active.id);
    const newIndex = song.sections.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      setListFlash({ message: "拖拽失败：段落索引无效", kind: "error" });
      return;
    }

    const newRaw = reorderRawSectionBlocksForDrag(
      draftRaw,
      song.sections.length,
      oldIndex,
      newIndex,
    );

    if (newRaw === null) {
      setListFlash({ message: "拖拽失败：原始稿段落不同步", kind: "error" });
      return;
    }

    onDraftRawChange(newRaw);
    upsert(
      patchSong(song, (draft) => {
        draft.sections = arrayMove(draft.sections, oldIndex, newIndex);
        draft.rawText = newRaw;
      }),
    );
  };

  const addSection = () => {
    const label = newSectionLabel.trim();
    if (!label) return;
    upsert(
      patchSong(song, (d) => {
        d.sections.push({
          id: newId(),
          label: label.trim(),
          lines: [{ lyric: " ", chords: [] }],
        });
      }),
    );
    setNewSectionOpen(false);
    setNewSectionLabel("Bridge");
  };

  const canDeleteRow = song.sections.length > 1;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
    >
      <div className="relative border-b border-[var(--hair)] bg-transparent p-3">
        {listFlash ? (
          <div
            className={`pointer-events-none absolute right-3 top-2 z-20 max-w-[11rem] rounded-md px-2.5 py-1 text-center text-[11px] shadow-sm ${
              listFlash.kind === "error"
                ? "bg-red-600/90 text-white"
                : listFlash.kind === "delete"
                ? "bg-stone-500/90 text-white"
                : "bg-stone-700/90 text-white"
            }`}
            role="status"
          >
            {listFlash.message}
          </div>
        ) : null}
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              段落顺序
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNewSectionOpen(true)}
            className="cs-control h-auto shrink-0 rounded-full px-3 py-1 text-xs font-medium text-amber-900 transition hover:bg-amber-50"
          >
            + 段落
          </button>
        </div>
        <SortableContext
          items={sectionIds}
          strategy={verticalListSortingStrategy}
        >
          <ul className="space-y-2">
            {song.sections.map((sec, sectionIndex) => (
              <li key={sec.id}>
                <SortableSectionItem
                  id={sec.id}
                  label={sec.label.trim() || "（无标签）"}
                  menuOpen={openMenuSectionId === sec.id}
                  onMenuButtonClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuSectionId((v) => (v === sec.id ? null : sec.id));
                  }}
                  onDuplicate={() => duplicateSectionAt(sectionIndex)}
                  onDelete={() => deleteSectionAt(sectionIndex)}
                  canDelete={canDeleteRow}
                  menuPanelRef={menuPanelRef}
                  menuTriggerRef={(el) => {
                    if (el) menuTriggerRefs.current.set(sec.id, el);
                    else menuTriggerRefs.current.delete(sec.id);
                  }}
                />
              </li>
            ))}
          </ul>
        </SortableContext>
      </div>
      <PromptConfirmModal
        open={newSectionOpen}
        mode="prompt"
        title="新增段落"
        description="请输入段落标签"
        value={newSectionLabel}
        placeholder="例如 Bridge"
        confirmText="新增"
        onValueChange={setNewSectionLabel}
        onCancel={() => setNewSectionOpen(false)}
        onConfirm={addSection}
      />
    </DndContext>
  );
}
