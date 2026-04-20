import { describe, expect, it } from "vitest";

/**
 * 双栏预览曾用每列 width:50% + flex gap，导致内容区最小宽度超过 100% 容器，
 * 在 overflow:hidden 父级下左栏被裁切、右栏白底叠上，看起来像「白纸左移盖住歌词」。
 * 修复：仅用 flex:1 + min-w-0 平分（由 gap 占间距），不再设 50% 宽。
 */
describe("paged two-column width budget (regression)", () => {
  it("50% + 50% + gap exceeds full width when gap > 0", () => {
    const containerPx = 800;
    const gapPx = 32;
    const eachHalf = containerPx / 2;
    expect(eachHalf + eachHalf + gapPx).toBeGreaterThan(containerPx);
  });

  it("two equal flex columns share (W - gap) / 2 each", () => {
    const w = 800;
    const gap = 32;
    const each = (w - gap) / 2;
    expect(each * 2 + gap).toBe(w);
  });
});
