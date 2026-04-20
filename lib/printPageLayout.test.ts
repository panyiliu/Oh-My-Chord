import { describe, expect, it } from "vitest";

/**
 * 文档化：可印区域高度应小于「整页纸」高度（@page margin）。
 * 若 UI 卡片 min-height 取满 heightMm，打印时易高于可印区，触发 avoid 整块换页 → 空白页。
 * 打印时由 globals.css 放开路由 overflow，避免只出一页。
 */
describe("print page box sanity", () => {
  it("A4 printable body height is less than full sheet height (mm)", () => {
    const a4h = 297;
    const marginTop = 12;
    const marginBottom = 12;
    const printable = a4h - marginTop - marginBottom;
    expect(printable).toBeLessThan(a4h);
    expect(printable).toBe(273);
  });
});
