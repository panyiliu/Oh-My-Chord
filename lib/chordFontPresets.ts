/** 段落标签 / 歌词 / 和弦共用的英文字体预设 */
export const FONT_FAMILY_PRESETS: { label: string; value: string }[] = [
  { label: "等宽（默认）", value: "var(--font-mono)" },
  { label: "Times New Roman", value: '"Times New Roman", Times, serif' },
  { label: "Georgia", value: "Georgia, serif" },
  {
    label: "Palatino",
    value: '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
  },
  { label: "Garamond", value: "Garamond, EB Garamond, serif" },
  { label: "Arial / Helvetica", value: '"Helvetica Neue", Helvetica, Arial, sans-serif' },
  { label: "Courier New", value: '"Courier New", Courier, monospace' },
];

/** @deprecated 使用 FONT_FAMILY_PRESETS */
export const CHORD_FONT_PRESETS = FONT_FAMILY_PRESETS;
