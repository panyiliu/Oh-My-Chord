# 阶段 2 最小 PoC（T2.2）

更新时间：2026-04-22

## 目的

验证“关闭关键兜底”后，DOM 页数与 PDF 页数是否仍一致，从而判断当前是否具备直接下线兜底的条件。

---

## PoC 方法

脚本：`scripts/debug-print-automation.mjs`（已支持 `PRINT_QUERY` 注入打印页 feature flags）

基准集：

- B1: `7a8be827-487f-4472-a8dc-f805acbadb86`（单页）
- B2: `f28289ca-aa41-45e5-b181-907c87f0b49b`（多页）
- B3: `1ba93e0a-6314-4103-82fa-ed66cd44307c`（多页）

两组实验：

1. **Control（默认兜底开启）**
   - 查询参数：无（默认）
2. **Variant（关闭打印兜底）**
   - 查询参数：`ff_print_zoom=0&ff_single_page_auto_height=0`

环境：

- `BASE_URL=http://127.0.0.1:3001`
- Next.js dev server

---

## PoC 结果

### 1) Control（默认兜底开启）

| Case | DOM 页数 | PDF(preferCSS) | PDF(A4) | 结论 |
|---|---:|---:|---:|---|
| B1 | 1 | 1 | 1 | 一致 |
| B2 | 2 | 2 | 2 | 一致 |
| B3 | 2 | 2 | 2 | 一致 |

### 2) Variant（关闭 print zoom + 单页 auto-height）

| Case | DOM 页数 | PDF(preferCSS) | PDF(A4) | 结论 |
|---|---:|---:|---:|---|
| B1 | 1 | 2 | 2 | 断层（多出 1 页） |
| B2 | 2 | 3 | 3 | 断层（多出 1 页） |
| B3 | 2 | 3 | 3 | 断层（多出 1 页） |

---

## 结论

当前基线下，若直接关闭关键打印兜底，会出现系统性“DOM 与 PDF 页数断层”。  
因此阶段 3 的“兜底下线”尚不具备条件，必须先继续阶段化收敛（路线 A）。

---

## 原始输出摘录（关键字段）

- Control 示例（B2）：
  - `domPageContainers: 2`
  - `beforePrintProbe.computedZoom: "0.99"`
  - `pdfNumPagesPrefer: 2`
- Variant 示例（B2）：
  - `domPageContainers: 2`
  - `beforePrintProbe.computedZoom: "1"`
  - `pdfNumPagesPrefer: 3`

