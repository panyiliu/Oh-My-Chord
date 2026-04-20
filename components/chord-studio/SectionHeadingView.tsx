"use client";

import { defaultStyleConfig, type StyleConfig } from "@/lib/types";

type Props = {
  label: string;
  style: StyleConfig;
  /** 与 `ChordLineView` 的 `emBased` 配套：父级 `.chord-score-print-body` 设 `fontSize`（px）为 1em 基准 */
  emBased?: boolean;
};

/** 预览 / 打印中的段落标签，如 [Chorus]；无标签段（label 为空）不渲染 */
export function SectionHeadingView({ label, style, emBased }: Props) {
  if (label.trim() === "") return null;
  const st = { ...defaultStyleConfig(), ...style };
  const lx = Math.max(1, st.lyricFontSize);
  const sectionEm = (st.sectionFontSize / lx).toFixed(4);
  return (
    <h2
      className="mb-3 border-b-2 border-gray-200 pb-1 text-sm font-semibold uppercase tracking-wide dark:border-stone-600"
      style={{
        fontFamily: st.sectionFontFamily,
        fontSize: emBased ? `${sectionEm}em` : st.sectionFontSize,
        color: st.sectionColor,
        fontWeight: st.sectionBold ? 600 : 400,
      }}
    >
      [{label}]
    </h2>
  );
}
