"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  SIDEBAR_LAYOUT_OPTIONS,
  sidebarLayoutLabel,
  type SidebarLayout,
} from "@/lib/uiPrefs";

const PANEL_GAP = 8;
const VIEW_MARGIN = 8;
/** 与 min-w + padding 大致匹配，用于首帧钳制；随后用实际宽度修正 */
const PANEL_WIDTH_EST = 168;

type SidebarLayoutControlProps = {
  layout: SidebarLayout;
  collapsed: boolean;
  onChange: (v: SidebarLayout) => void;
};

function clampPanelPosition(
  trigger: DOMRect,
  panelW: number,
  panelH: number,
): { left: number; top: number } {
  let left = trigger.right + PANEL_GAP;
  const maxLeft = window.innerWidth - panelW - VIEW_MARGIN;
  if (left > maxLeft) left = Math.max(VIEW_MARGIN, maxLeft);
  if (left < VIEW_MARGIN) left = VIEW_MARGIN;

  let top = trigger.top;
  const maxTop = window.innerHeight - panelH - VIEW_MARGIN;
  if (top > maxTop) top = Math.max(VIEW_MARGIN, maxTop);
  if (top < VIEW_MARGIN) top = VIEW_MARGIN;

  return { left, top };
}

function LayoutIcon() {
  return (
    <svg
      viewBox="0 0 18 18"
      xmlns="http://www.w3.org/2000/svg"
      className="cs-duotone-icon"
      aria-hidden
    >
      <rect x="1" y="3" width="6" height="12" rx="1" />
      <rect x="11" y="3" width="6" height="12" rx="1" />
    </svg>
  );
}

export function SidebarLayoutControl({
  layout,
  collapsed,
  onChange,
}: SidebarLayoutControlProps) {
  const [open, setOpen] = useState(false);
  const [panelPos, setPanelPos] = useState<{ left: number; top: number }>({
    left: 0,
    top: 0,
  });
  const [animateIn, setAnimateIn] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const reposition = useCallback(() => {
    const t = triggerRef.current;
    const p = panelRef.current;
    if (!t) return;
    const tr = t.getBoundingClientRect();
    const pw = p?.offsetWidth ?? PANEL_WIDTH_EST;
    const ph = p?.offsetHeight ?? 120;
    setPanelPos(clampPanelPosition(tr, pw, ph));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    reposition();
    const id = requestAnimationFrame(() => reposition());
    return () => cancelAnimationFrame(id);
  }, [open, layout, collapsed, reposition]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => reposition();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [open, reposition]);

  useEffect(() => {
    if (!open) {
      setAnimateIn(false);
      return;
    }
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setAnimateIn(true));
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const node = e.target as Node;
      if (triggerRef.current?.contains(node)) return;
      if (panelRef.current?.contains(node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (v: SidebarLayout) => {
    onChange(v);
    setOpen(false);
  };

  const panel =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={panelRef}
            role="listbox"
            aria-label="侧栏布局"
            className={`min-w-[10rem] rounded-xl border border-[var(--hair)] bg-[var(--surface)] py-1 text-sm shadow-lg transition-[opacity,transform] duration-200 ease-out ${
              animateIn
                ? "translate-x-0 opacity-100"
                : "-translate-x-1.5 opacity-0"
            }`}
            style={{
              position: "fixed",
              left: panelPos.left,
              top: panelPos.top,
              zIndex: 60,
            }}
          >
            {SIDEBAR_LAYOUT_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={o.value === layout}
                onClick={() => pick(o.value)}
                className={`cs-btn cs-btn-ghost flex h-auto w-full items-center rounded-none px-3 py-2 text-left text-[var(--ink)] transition hover:bg-[var(--sidebar-hover)] ${
                  o.value === layout ? "bg-[var(--sidebar-active-bg)] font-medium text-[var(--sidebar-active-text)]" : ""
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="mb-2">
      <button
        ref={triggerRef}
        type="button"
        title="侧栏布局"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className={`cs-btn cs-btn-secondary cs-sidebar-btn flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-[var(--ink)] transition hover:bg-[var(--sidebar-hover)] ${
          collapsed ? "justify-center px-1.5" : ""
        }`}
      >
        {collapsed ? (
          <span className="cs-sidebar-icon-wrap" aria-hidden>
            <LayoutIcon />
          </span>
        ) : (
          <>
            <span className="min-w-0 flex-1 truncate text-left font-medium">
              {sidebarLayoutLabel(layout)}
            </span>
            <span
              className={`shrink-0 text-[10px] text-stone-500 transition-transform dark:text-stone-400 ${
                open ? "rotate-180" : ""
              }`}
              aria-hidden
            >
              ▼
            </span>
          </>
        )}
      </button>
      {panel}
    </div>
  );
}
