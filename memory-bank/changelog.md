# 变更日志

> 由 AI 自动维护，修复类条目引用 fix-log 获取详情

---

（记录从此开始）

## 2026-04-21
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
