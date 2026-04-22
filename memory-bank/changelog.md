# 变更日志

> 由 AI 自动维护，修复类条目引用 fix-log 获取详情

---

（记录从此开始）

## 2026-04-22
- [修改] 打印分页治理文档闭环：完成 T9.1/T9.2/T9.3，固化主副路径边界与三类兜底的保留/下线/回滚条件；同步修正证据文档中的安全余量事实（`+48`）并清理误导性注释
  文件：`optimizations/print-pagination/decision.md`，`optimizations/print-pagination/todo.md`，`optimizations/print-pagination/evidence.md`，`components/chord-studio/SongPrintShell.tsx`
- [新增] 打印 snapshot 服务端持久化与跨设备回放：新增 `/api/print-snapshot`（TTL + 清理），/print 在 `snapshot_key` localStorage miss 时回源恢复；导出优先绑定服务端 id 作为 `snapshotTraceId`，并增强调试脚本输出对照
  文件：`app/api/print-snapshot/route.ts`，`lib/printViewSnapshot.ts`，`components/chord-studio/SongPrintShell.tsx`，`scripts/debug-export-snapshot-key.mjs`，`optimizations/print-pagination/policy.md`，`optimizations/print-pagination/todo.md`
- [修改] 打印分页 TODO 状态收敛：将已修复的 `T8.5`（首页容器溢出）从待办改为已完成，并补充 fix-log 对应锚点，避免排期误判
  文件：`optimizations/print-pagination/todo.md`
- [新增] 导出链路快照追踪：`/api/export-pdf` 请求新增 `snapshotTraceId`，服务端响应回传 `X-Print-Snapshot-Id`，用于导出产物追溯
  文件：`lib/export/professionalPdfTypes.ts`，`components/chord-studio/SongPrintShell.tsx`，`app/api/export-pdf/route.ts`
- [新增] 分页门禁升级为三方对账：`debug-print-automation` 输出 `modelPages`，`print-pagination-gate` 对账 `model/dom/pdf` 并落盘摘要
  文件：`scripts/debug-print-automation.mjs`，`scripts/print-pagination-gate.mjs`，`optimizations/print-pagination/todo.md`
- [新增] 模型化分页 MVP：新增 `paginateModel(blocks, layoutConfig)`（single/double + 首页预留）及单测，用于后续接入主链路
  文件：`lib/layout/modelPaginator.ts`，`lib/layout/modelPaginator.test.ts`，`optimizations/print-pagination/todo.md`
- [修复] 打印预览/导出 PDF 丢失指法图：printUrl 补齐 `show_chords` 状态 → 详见 fix-log #2026-04-22-09
  文件：`lib/printViewSnapshot.ts`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/SongEditorShell.tsx`，`lib/diagramLab/diagramLabPrintSync.ts`，`lib/printViewSnapshot.test.ts`
- [修改] `/print` 页打印动作改为 PDF 单一路径：打印预览与导出 PDF 统一复用 `/api/export-pdf`，不再调用 `window.print()`，并补充交付测试记录 → 详见 fix-log #2026-04-22-07
  文件：`components/chord-studio/SongPrintShell.tsx`，`optimizations/print-pagination/README.md`，`optimizations/print-pagination/artifacts/2026-04-22-print-single-path-via-pdf.md`
- [新增] 打印分页取证标准化：新增人工取证模板与“分页真相定义”文档，统一记录系统打印设置/三套页数对照，并明确 PDF 为唯一裁决标准
  文件：`optimizations/print-pagination/evidence-template.md`，`optimizations/print-pagination/pagination-truth-definition.md`
- [新增] 建立打印分页“单一真相”优化资料包：整理真相证据、问题清单、目标态、分阶段计划与 TODO，作为后续分阶段重构与验收的统一入口
  文件：`optimizations/README.md`，`optimizations/print-pagination/README.md`，`optimizations/print-pagination/evidence.md`，`optimizations/print-pagination/problems.md`，`optimizations/print-pagination/goals.md`，`optimizations/print-pagination/plan.md`，`optimizations/print-pagination/todo.md`
- [新增] 打印分页阶段 0 基线：建立 3 个基准 SONG_ID（单页/多页）并运行 `debug-print-automation` 固化 DOM/PDF 对账摘要
  文件：`optimizations/print-pagination/baselines.md`，`optimizations/print-pagination/artifacts/README.md`
- [修改] 打印分页阶段 1（兜底隔离）：为 `beforeprint zoom`、单页 `height:auto` 特判、导出 `pageRanges` 增加可开关控制（默认行为不变，便于后续逐步下线）
  文件：`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/ChordScoreSheet.tsx`，`components/chord-studio/ug-print/UgScore.tsx`，`app/globals.css`，`app/api/export-pdf/route.ts`，`lib/export/professionalPdfTypes.ts`，`optimizations/print-pagination/README.md`，`optimizations/print-pagination/todo.md`
- [新增] 打印分页阶段 2：完成路线选型与最小 PoC，对照“兜底开启/关闭”在基准集上的页数一致性，并确认当前关闭关键兜底会复发 DOM/PDF 页数断层
  文件：`optimizations/print-pagination/decision.md`，`optimizations/print-pagination/poc.md`，`optimizations/print-pagination/README.md`，`optimizations/print-pagination/todo.md`，`scripts/debug-print-automation.mjs`
- [修复] 打印路由动态参数访问告警：`/print/[songId]` 改为 await params 后再读取 `songId`，消除 Next 15 同步 params 错误 → 详见 fix-log #2026-04-22-01
  文件：`app/print/[songId]/page.tsx`
- [修改] 打印分页阶段 3 前置灰度：新增 `pageRanges` 导出对账脚本并完成基准集 ON/OFF 证据落盘，确认“默认兜底开启可灰度观察，关闭打印兜底后仍不可直接下线”
  文件：`scripts/debug-export-page-ranges.mjs`，`optimizations/print-pagination/artifacts/2026-04-22-pageRanges-gray-check.md`，`optimizations/print-pagination/todo.md`
- [修复] 打印分页阶段 3 连续执行：`beforeprint zoom` 降级为仅多页触发；导出 `pageRanges` 默认关闭且保留回滚；单页 `height:auto` 完成证据化评估并保留兜底 → 详见 fix-log #2026-04-22-02
  文件：`components/chord-studio/SongPrintShell.tsx`，`app/api/export-pdf/route.ts`，`scripts/debug-export-page-ranges.mjs`，`scripts/debug-print-stage3-matrix.mjs`，`optimizations/print-pagination/README.md`，`optimizations/print-pagination/todo.md`，`optimizations/print-pagination/artifacts/2026-04-22-t3-1-zoom-degrade.md`，`optimizations/print-pagination/artifacts/2026-04-22-t3-2-pageranges-default-off.md`，`optimizations/print-pagination/artifacts/2026-04-22-t3-3-single-page-auto-height-decision.md`
- [修复] `/print` 路由 hydration mismatch：统一 SSR/CSR 首帧加载分支，避免服务端“载入曲库…”与客户端首屏打印页不一致 → 详见 fix-log #2026-04-22-03
  文件：`components/chord-studio/SongPrintShell.tsx`
- [修复] 导出PDF按钮失效：导出 printUrl 从 `snapshot=` 超长改为 `snapshot_key` 短链接，并在服务端导出前注入 localStorage 以可复现渲染 → 详见 fix-log #2026-04-22-04
  文件：`components/chord-studio/SongPrintShell.tsx`，`app/api/export-pdf/route.ts`，`scripts/debug-export-snapshot-key.mjs`，`optimizations/print-pagination/artifacts/2026-04-22-export-pdf-button-fix.md`
- [新增] 打印分页 Stage 4：扩展基准 SONG_ID（长谱/临界），并新增 DOM vs PDF 回归门禁脚本（解析矩阵 NDJSON 输出摘要），用于后续兜底下线/单一真相重构的统一验收
  文件：`optimizations/print-pagination/baselines.md`，`optimizations/print-pagination/todo.md`，`scripts/select-print-baselines.mjs`，`scripts/print-pagination-gate.mjs`，`optimizations/print-pagination/artifacts/2026-04-22-stage4-baselines-expand-matrix.md`，`optimizations/print-pagination/artifacts/2026-04-22-gate-dom-vs-pdf-*.md`
- [新增] 打印分页 Stage 4：尾页空白门禁（启发式）——对每首基准曲目输出 DOM/PDF 页数与“最后一页内容覆盖率”指标，并对可疑尾页打标落盘
  文件：`scripts/print-tail-blank-gate.mjs`，`optimizations/print-pagination/artifacts/2026-04-22-gate-tail-blank-*.md`
- [修改] 打印分页 Stage 4 尾页门禁升级为“指标+证据图”模式：每首基准曲目自动输出最后一页截图，便于对可疑尾页做人工复核；并补充 default/zoom_off 双场景结果记录
  文件：`scripts/print-tail-blank-gate.mjs`，`optimizations/print-pagination/artifacts/2026-04-22-t4-3-tail-blank-gate-visual-proof.md`
- [修复] `/print` 链路移除 7530 调试 ingest 噪声并收敛首屏挂载门控，降低 dev 场景 hydration 风险与 QA 噪声 → 详见 fix-log #2026-04-22-05
  文件：`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/ChordScoreSheet.tsx`，`components/chord-studio/ug-print/UgScore.tsx`，`components/chord-studio/StylePanel.tsx`，`lib/chordCollection/client.ts`，`optimizations/print-pagination/artifacts/2026-04-22-t4-4-print-noise-cleanup-and-hydration-hardening.md`
- [新增] 打印分页一键回归入口：新增 `npm run print:regress` 串联矩阵与两类门禁（DOM vs PDF、尾页空白+最后一页截图），并在 `optimizations/print-pagination/README.md` 增补使用说明
  文件：`scripts/print-regression.mjs`，`package.json`，`optimizations/print-pagination/README.md`
- [修复] 打印分页回归门禁“假失败”：矩阵日志支持按运行隔离并默认清空，避免 gate 混入历史超时记录 → 详见 fix-log #2026-04-22-06
  文件：`scripts/debug-print-stage3-matrix.mjs`，`scripts/print-regression.mjs`
- [修复] 指法图预览与打印/PDF 大小不一致：统一 Diagram Lab 与 `/print` 的 SVG 缩放契约，并确保导出在 print media 下 settle → 详见 fix-log #2026-04-22-10
  文件：`app/globals.css`，`app/api/export-pdf/route.ts`

## 2026-04-21
- [修复] 打印预览隐藏指法变体左右按钮：仅在打印预览路由下隐藏汇总区 footer 导航控件，避免预览/打印语境出现交互调参元素 → 详见 fix-log #2026-04-21-07
  文件：`app/globals.css`
- [修复] 预览链接短链化并消除 hydration mismatch：渲染期保持稳定 snapshot URL，点击预览时改用 `snapshot_key` 短链，打印页优先短链回退旧参数 → 详见 fix-log #2026-04-21-06
  文件：`lib/printViewSnapshot.ts`，`components/chord-studio/SongEditorShell.tsx`，`components/chord-studio/SongPrintShell.tsx`，`lib/printViewSnapshot.test.ts`
- [修复] 批量清理未命名曲谱（空标题/未命名/untitled），并同步删除对应 score JSON 文件 → 详见 fix-log #2026-04-21-05
  文件：数据库曲谱表（`scoreRecord`/`songRecord`），`data/scores/*.json`
- [修复] 打印第一页预留高度估算与真实汇总参数对齐：分页前改用参数化预留估算（含 cols/gap/svgHeight 等），修复“第一页未铺满就提前分页” → 详见 fix-log #2026-04-21-04
  文件：`lib/printSummaryReserveEstimate.ts`，`components/chord-studio/ug-print/UgScore.tsx`，`lib/printSummaryReserveEstimate.test.ts`
- [修复] 打印预览中变体按钮行仍偏右：底部变体区按把位槽宽半值左移并与主图同轴，实测中轴偏差归零 → 详见 fix-log #2026-04-21-03
  文件：`app/globals.css`，`components/chord-studio/svguitar/ChordDiagramSummary.tsx`
- [修复] 打印汇总把位字号放大引发缩图与中轴错位：把位槽宽改为固定可调，新增把位横向偏移参数，并将标题/主图/变体区统一到同一中轴 → 详见 fix-log #2026-04-21-02
  文件：`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`app/globals.css`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/StylePanel.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`lib/diagramLab/diagramLabTypes.ts`，`lib/diagramLab/diagramLabLiveSync.ts`，`lib/diagramLab/diagramLabPrintSync.ts`，`components/chord-studio/ChordScoreSheet.tsx`，`components/chord-studio/ug-print/UgScore.tsx`
- [修复] 打印汇总三段式垂直中轴：plain 模式中将变体按钮从绝对定位改为正常流布局，标题/主图/按钮统一以主图槽位为基准垂直排布 → 详见 fix-log #2026-04-21-01
  文件：`app/globals.css`
- [修复] 把位标签间距与锚点稳定性：收紧右侧标签槽宽，并将标签锚点改为稳定比例位置，字号缩放时对齐关系不再明显漂移 → 详见 fix-log #2026-04-21-01
  文件：`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`app/globals.css`
- [新增] 视觉回归抓图脚本（before/after changelog + fret/arrow 专项）用于 print/diagram-lab UI 对比留档
  文件：`scripts/visual-qa-capture.mjs`，`scripts/visual-qa-fret-arrow-capture.mjs`

## 2026-04-20
- [修复] 打印汇总把位字号改为独立文本层：关闭 svguitar 内置把位标签并在外层固定锚点渲染，把位字号与和弦图几何彻底解耦；同时统一字号安全上限（8~120）与多入口参数钳制 → 详见 fix-log #2026-04-20-06
  文件：`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`components/chord-studio/svguitar/SvguitarChordDiagram.tsx`，`app/globals.css`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/StylePanel.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`lib/diagramLab/diagramLabPrintSync.ts`
- [修复] 变体箭头按钮补齐 hover/click 轻交互动效，并放开把位字号上限（移除渲染层硬钳制）→ 详见 fix-log #2026-04-20-05
  文件：`app/globals.css`，`lib/svguitar/fretLabelReadability.ts`，`lib/svguitar/fretLabelReadability.test.ts`，`components/chord-studio/StylePanel.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`scripts/visual-qa-fret-arrow.mjs`
- [修复] 指法汇总四问题：间距 0 仍留白、把位字号放大缩图、标题字号推图、D 类和弦把位数字异常 → 详见 fix-log #2026-04-20-04
  文件：`app/globals.css`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`lib/svguitar/fretLabelReadability.ts`，`lib/chordCollection/toSvguitarChord.ts`，`lib/chordCollection/toSvguitarChord.test.ts`，`lib/svguitar/fretLabelReadability.test.ts`，`scripts/visual-qa-diagram-lab.mjs`
- [修复] 单页打印预览空白尾页：新增分页数量标记并仅对单页取消 `.page-container` 固定高度，避免像素取整触发额外空白页 → 详见 fix-log #2026-04-20-03
  文件：`components/chord-studio/ug-print/UgScore.tsx`，`app/globals.css`
- [修复] 打印弹窗尾页空白二次硬化：提高 `beforeprint` 自适应 zoom 的安全余量，并统一非末页分页语义为 `break-after: page` + `page-break-after: always` → 详见 fix-log #2026-04-20-02
  文件：`components/chord-studio/SongPrintShell.tsx`，`app/globals.css`
- [修复] 打印页「打印预览」弹窗偶发多 1 页空白尾页：`beforeprint` 从固定 zoom 改为按当前分页与滚动高度计算自适应 zoom，并在应用后触发 reflow 稳定 Chromium 采样 → 详见 fix-log #2026-04-20-01
  文件：`components/chord-studio/SongPrintShell.tsx`

## 2026-04-17
- [修改] 打印页指法图汇总区：支持每行列数/图高度调节，并为左右切换加入轻量动画
  文件：`app/globals.css`，`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/StylePanel.tsx`，`components/chord-studio/ChordScoreSheet.tsx`，`components/chord-studio/ug-print/UgScore.tsx`
- [修复] 打印页指法图汇总区：卡片过高、动画串扰、FR 可读性不足 → 详见 fix-log #2026-04-17-01
  文件：`app/globals.css`，`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`components/chord-studio/SongPrintShell.tsx`
- [修改] 打印页指法图风格对齐 UG：收敛和弦图几何、压缩排版密度、弱化箭头按钮与卡片描边，统一标题/FR 字号基线
  文件：`components/chord-studio/svguitar/SvguitarChordDiagram.tsx`，`app/globals.css`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/StylePanel.tsx`
- [新增] 独立 `/diagram-lab` 指法图参数实验室：完整参数面板、本地持久化、JSON 复制、无指法图过滤
  文件：`app/diagram-lab/page.tsx`，`components/chord-studio/diagram-lab/DiagramLabPage.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`components/chord-studio/diagram-lab/DiagramPreviewCard.tsx`，`lib/diagramLab/diagramLabTypes.ts`，`lib/diagramLab/diagramLabStorage.ts`，`app/globals.css`
- [修改] `/diagram-lab` 升级为打印仿真调参实验室：补齐 Playground 参数分组、增加参数筛选、实时打印链接同步、首横按加粗专参
  文件：`components/chord-studio/diagram-lab/DiagramLabPage.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`lib/diagramLab/diagramLabTypes.ts`，`lib/diagramLab/diagramLabPrintSync.ts`，`app/globals.css`
- [修改] Diagram Lab 全屏布局重构：移除左侧和弦列表，改为工作区顶部搜索+和弦选择，参数区与预览区铺满屏幕
  文件：`components/chord-studio/diagram-lab/DiagramLabPage.tsx`，`app/globals.css`
- [修改] 新增“显示和弦卡片背景”开关，支持预览与打印汇总仅显示和弦图本体
  文件：`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`components/chord-studio/diagram-lab/DiagramPreviewCard.tsx`，`components/chord-studio/diagram-lab/DiagramLabPage.tsx`，`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`components/chord-studio/SongPrintShell.tsx`，`app/globals.css`
- [修复] Diagram Lab 与打印页联动遗漏（箭头字符/风格等）→ 详见 fix-log #2026-04-17-02
  文件：`lib/diagramLab/diagramLabLiveSync.ts`，`lib/diagramLab/diagramLabPrintSync.ts`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`components/chord-studio/ChordScoreSheet.tsx`，`components/chord-studio/ug-print/UgScore.tsx`

## 2026-04-18
- [修复] dev 启动失败：instrumentation warmupUgHeadless 不是函数 → 详见 fix-log #2026-04-18-01
  文件：`instrumentation.ts`，`lib/server/ugSimulateFetch.ts`
- [修改] 打印指法图汇总区：关闭卡片背景时改为纯图占位；首横按加粗支持联动到打印页；Diagram Lab 参数面板提升为 5 列
  文件：`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`app/globals.css`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/StylePanel.tsx`，`components/chord-studio/ug-print/UgScore.tsx`，`components/chord-studio/ChordScoreSheet.tsx`，`lib/diagramLab/diagramLabLiveSync.ts`，`lib/diagramLab/diagramLabPrintSync.ts`，`components/chord-studio/diagram-lab/DiagramLabPage.tsx`，`lib/diagramLab/firstBarreEmphasis.ts`
- [新增] Diagram Lab：默认展示更多和弦，并支持自定义谱面文本（和弦/歌词）直接编辑
  文件：`lib/diagramLab/diagramLabTypes.ts`，`components/chord-studio/diagram-lab/DiagramLabPage.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`app/globals.css`
- [修复] Diagram Lab：编辑谱面文本自动启用并迁移提升默认可见和弦数，避免仍显示 6 个和弦 → 详见 fix-log #2026-04-18-03
  文件：`lib/diagramLab/diagramLabTypes.ts`，`components/chord-studio/diagram-lab/DiagramLabPage.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`
- [新增] 正式打印预览：默认关闭和弦卡片背景，并提供指法图风格 NORMAL/HANDWRITTEN 选项
  文件：`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/StylePanel.tsx`
- [修复] 正式打印预览：把位字号可调范围/显示品数默认/图尺寸参数入口/纯图模式标题与变体按钮可见性
  文件：`components/chord-studio/svguitar/SvguitarChordDiagram.tsx`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/StylePanel.tsx`，`app/globals.css`

## 2026-04-19
- [修改] 打印指法汇总：和弦名/变体区与图间距可调；图宽 CSS 生效；图高固定指法占位区并与「卡片底部留白」解耦；新增布局归一化单测与 live-sync 字段
  文件：`app/globals.css`，`components/chord-studio/SongPrintShell.tsx`，`components/chord-studio/StylePanel.tsx`，`components/chord-studio/svguitar/ChordDiagramSummary.tsx`，`components/chord-studio/ChordScoreSheet.tsx`，`components/chord-studio/ug-print/UgScore.tsx`，`lib/diagramLab/diagramLabLiveSync.ts`，`lib/diagramLab/diagramLabTypes.ts`，`lib/diagramLab/diagramLabPrintSync.ts`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`lib/printSummaryChordDiagramLayout.ts`，`lib/printSummaryChordDiagramLayout.test.ts`，`lib/diagramLab/diagramLabPrintSync.test.ts`
- [修复] 打印指法汇总：把位字号与 Diagram Lab「把位与标记」一致联动；汇总 SVG 改为宽优先+max-height，减轻固定宽高对字号的压制 → 详见 fix-log #2026-04-19-01
  文件：`lib/diagramLab/diagramLabPrintSync.ts`，`components/chord-studio/diagram-lab/DiagramLabPage.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`，`components/chord-studio/StylePanel.tsx`，`app/globals.css`
- [修复] 打印指法汇总：每行列数 ≥7 时列模板 `minmax(0,1fr)` + 卡片 min-width  capped by 100%，避免撑破纸宽 → 详见 fix-log #2026-04-19-01
  文件：`app/globals.css`
- [修复] svguitar 固定画布内把位文字被递归缩小导致「把位字号」拉满仍极小：按字号自动提高 `sidePadding` 预留边距 → 详见 fix-log #2026-04-19-03
  文件：`lib/svguitar/fretLabelReadability.ts`，`components/chord-studio/svguitar/SvguitarChordDiagram.tsx`，`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`
