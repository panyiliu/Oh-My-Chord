# 基准集（Baselines）

更新时间：2026-04-22（strict v2）

本文件定义“阶段 0”基准 SONG_ID 集合。后续所有分页相关改动必须至少在此集合上跑对账脚本并记录结果。

运行脚本：

```bash
# dev server 需在 http://127.0.0.1:3000
# BASE_URL 可选（默认 3000）
SONG_ID="<id>" node scripts/debug-print-automation.mjs
```

---

## 基准 SONG_ID 列表

### B1. 单页（Single page）

- **SONG_ID**：`ac00a2e6-474c-4fdc-ab35-bd477b7fd2f6`（Annies Song / John Denver）
  - 期望：`domPageContainers=1`、`pdfNumPagesPrefer=1`、`pdfNumPagesA4=1`

### B2. 多页（Multi page）

- **SONG_ID**：`71da3dee-1691-4440-a835-914bcc67ff3e`（Take Me Home Country Roads）
  - 期望：`domPageContainers>=2`，并与 PDF 页数一致

### B3. 多页（Multi page / 不同内容形态）

- **SONG_ID**：`9c610d27-fa0d-4430-8f49-efd112f0e6aa`（Leaving On A Jet Plane）
  - 期望：`domPageContainers>=3`，并与 PDF 页数一致

---

## 当前基线对账摘要（2026-04-22 strict v2）

说明：以下数据来自 `scripts/debug-print-automation.mjs` 的控制台输出（JSON 单行）。

### B1：`ac00a2e6-474c-4fdc-ab35-bd477b7fd2f6`

```json
{"domPageContainers":1,"beforePrintProbe":{"computedZoom":"1","inlineStyleZoom":""},"pdfNumPagesPrefer":1,"pdfNumPagesA4":1,"scoreMetrics":{"scoreScrollHeight":747,"ratioToTwoSheets":0.3327335858585858,"ugZoom":"1"}}
```

### B2：`71da3dee-1691-4440-a835-914bcc67ff3e`

```json
{"domPageContainers":2,"beforePrintProbe":{"computedZoom":"0.99","inlineStyleZoom":"0.99"},"pdfNumPagesPrefer":2,"pdfNumPagesA4":2,"scoreMetrics":{"scoreScrollHeight":2223,"ratioToTwoSheets":0.9901830808080807,"ugZoom":"0.99"}}
```

### B3：`9c610d27-fa0d-4430-8f49-efd112f0e6aa`

```json
{"domPageContainers":3,"beforePrintProbe":{"computedZoom":"0.99","inlineStyleZoom":"0.99"},"pdfNumPagesPrefer":3,"pdfNumPagesA4":3,"scoreMetrics":{"scoreScrollHeight":3334,"ratioToTwoSheets":1.4850519079685744,"ugZoom":"0.99"}}
```

