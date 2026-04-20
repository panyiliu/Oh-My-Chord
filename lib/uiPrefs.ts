export type SidebarLayout = "expanded" | "collapsed" | "hover";

export const SIDEBAR_LAYOUT_OPTIONS: { value: SidebarLayout; label: string }[] =
  [
    { value: "expanded", label: "展开" },
    { value: "collapsed", label: "仅图标" },
    { value: "hover", label: "悬停展开" },
  ];

export function sidebarLayoutLabel(v: SidebarLayout): string {
  return SIDEBAR_LAYOUT_OPTIONS.find((o) => o.value === v)?.label ?? v;
}

const SIDEBAR_KEY = "chordly:sidebarLayout";
const THEME_KEY = "chordly:theme";

export function readSidebarLayout(): SidebarLayout {
  if (typeof window === "undefined") return "expanded";
  const v = localStorage.getItem(SIDEBAR_KEY);
  if (v === "collapsed" || v === "hover") return v;
  return "expanded";
}

export function writeSidebarLayout(v: SidebarLayout): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SIDEBAR_KEY, v);
  window.dispatchEvent(new Event("chordly-sidebar-layout"));
}

export type AppTheme = "light" | "dark" | "system";

export function readTheme(): AppTheme {
  if (typeof window === "undefined") return "system";
  const v = localStorage.getItem(THEME_KEY);
  if (v === "light" || v === "dark" || v === "system") return v;
  return "system";
}

export function writeTheme(v: AppTheme): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(THEME_KEY, v);
}
