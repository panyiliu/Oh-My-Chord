# 问题与修复记录

> 由 AI 自动维护，每个条目有唯一 ID，changelog 通过 ID 引用

---

（记录从此开始）

## #2026-04-20-04 | 指法汇总参数互相干扰（间距/标题/把位）与 D 和弦把位显示异常
- 现象：
  - 和弦名与图间距调到 0 仍有肉眼明显空隙
  - 把位字号调大时和弦图一起变小
  - 标题字号变更时和弦图上下轻微漂移
  - D 和弦这类无横按且二品起手的开放型和弦仍显示把位数字
- 原因：
  - 标题区存在固定 `min-height`，与可调间距参数叠加
  - 可读性补丁通过增大 `sidePadding` 解决把位文本空间，副作用是压窄琴颈导致缩图
  - 汇总卡片外部标题与 svg 内部标题共存，`titleFontSize` 作用于内部布局
  - 和弦转换逻辑仅按最小按品决定 `position`，缺少开放型无横按例外
- 方案：
  - 关键：`app/globals.css`、`components/chord-studio/SongPrintShell.tsx`、`components/chord-studio/svguitar/ChordDiagramSummary.tsx`、`lib/svguitar/fretLabelReadability.ts`、`lib/chordCollection/toSvguitarChord.ts`
  - 去掉标题容器固定最小高度，标题字号改走外部 CSS 变量
  - 把位可读性改为“钳制把位字号”，不再修改 `sidePadding`
  - 汇总图渲染时清空 svg 内标题，只保留卡片外部标题
  - 对“无横按 + 有空弦 + 最低按品>=2”的开放型和弦强制 `position=1`
- 结果：已修复（新增单测覆盖把位钳制与 D/Bm 显示规则，视觉回归脚本已执行）

## #2026-04-20-03 | 单页打印预览空白尾页（多页正常）
- 现象：
  - 打印预览内部只有 1 页时，点击「打印预览」后弹窗会多出 1 页空白
  - 打印预览内部大于 1 页时，弹窗页数基本正确
- 原因：
  - 单页场景下 `.page-container` 固定页高在部分 Chromium/驱动组合中触发像素取整越界，导致额外物理页
  - 多页场景因分页容器连续分布且缩放路径更稳定，未触发该单页临界
- 方案：
  - 关键：`components/chord-studio/ug-print/UgScore.tsx`、`app/globals.css`
  - `UgScore` 增加 `data-page-count`，暴露实际分页数给打印样式层
  - 仅在 `data-page-count="1"` 时取消 `.page-container` 固定 `height`（改为 `auto`），多页保持原固定页高
- 结果：已修复（自动化诊断：单页 `domPageContainers=1` 且 `pdfNumPages=1`；多页仍保持 `2->2`）

## #2026-04-20-02 | 打印弹窗尾页空白二次硬化（缩放边界与分页语义）
- 现象：
  - 个别环境中 `window.print()` 打印弹窗仍可能出现尾部空白页；页面内预览与导出 PDF 通常正常
- 原因：
  - 自适应 zoom 虽已接入，但安全余量较小，在部分 DPI/驱动组合下仍可能落入分页临界
  - 打印分页规则里旧分页属性语义不够明确（非末页 `page-break-after` 为 `auto`）
- 方案：
  - 关键：`components/chord-studio/SongPrintShell.tsx`、`app/globals.css`
  - 将 `PRINT_SCORE_ZOOM_MIN` 下探到 `0.95`，`PRINT_ZOOM_EPSILON` 提升到 `0.005`，使 `beforeprint` 缩放更保守
  - 非末页分页规则改为 `break-after: page` + `page-break-after: always`
- 结果：已修复（自动化诊断维持 DOM 页数与 PDF 页数一致；待你本机系统打印弹窗最终确认）

## #2026-04-20-01 | 打印弹窗预览比页面预览/导出 PDF 多 1 页空白尾页
- 现象：
  - 点击打印页的「打印预览」按钮后，系统打印弹窗比页面内分页预览和导出 PDF 多出 1 页空白页
- 原因：
  - `beforeprint` 固定写入 `zoom: 0.99` 在部分 Chromium/驱动组合下仍会落在分页边界，导致打印弹窗采样到“多 1 物理页”
  - 页面内预览由 `.page-container` 计数驱动，导出 PDF 路径又有 `pageRanges` 兜底，因此两者看起来正常，差异主要暴露在 `window.print()` 弹窗
- 方案：
  - 关键：`components/chord-studio/SongPrintShell.tsx`
  - 新增 `resolvePrintPreviewZoom()`：根据 `.page-container` 数量、单页高度与 `.ug-score-root.scrollHeight` 计算自适应 inline zoom
  - 在 `beforeprint` 应用该 zoom 后主动触发一次 reflow（读取 `offsetHeight`），提升系统打印预览对样式变更的稳定采样
- 结果：已修复（脚本回归维持 DOM 页数与 PDF 页数一致；等待你在本机打印弹窗最终确认）

## #2026-04-17-01 | 打印页指法图汇总区：高而空/动画串扰/FR 可读性不足
- 现象：
  - 10 列达成但卡片高度偏大，信息密度低
  - 点击某张卡片 `‹/›` 时其他卡片也出现动画
  - `2FR/5FR` 把位标签变小，调把位字号不明显
- 原因：
  - 卡片高度与图区域高度不联动，且图区域用 `flex:1` 撑大空白
  - 动画默认对所有 `<svg>` 命中，SVG 重建/替换会误触发非目标卡片动画
  - SVG 尺寸策略以宽度为主（10 列时横向挤压），把位标签随整体缩放变小并掩盖字号参数效果
- 方案：
  关键：`app/globals.css`（卡片高度推导/动画仅在 `data-nav-dir` 下触发/SVG 高度驱动），`components/chord-studio/svguitar/ChordDiagramSummary.tsx`（点击后短延迟清除 `data-nav-dir` 标记）
- 结果：已修复（待用户在 `/print` 实际验证高把位和弦与 10 列效果）

## #2026-04-17-02 | Diagram Lab 多参数未联动到打印页（含箭头字符/风格）
- 现象：
  - 调参页内多项参数仅在 `/diagram-lab` 生效，`/print` 不更新
  - 典型包括：`箭头字符`、`风格(style)`、卡片相关开关与样式
- 原因：
  - live-sync payload 字段不全，部分参数未序列化
  - 打印页未消费对应字段，导致链路中断
  - 汇总区样式变量存在局部默认值覆盖，外部注入不生效
- 方案：
  关键：扩展 `DiagramLabLiveSyncPayload` 与 `buildLiveSyncPayloadFromLab`；打印页接收 `summaryChordSettings`、`summaryNavArrowGlyph`、`summaryCardEnabled`；`ChordDiagramSummary` 统一通过 CSS 变量与 glyph 函数渲染；补充轮询兜底和自动化回归脚本验证
- 结果：已修复（自动化测试 16 项参数联动全部通过）

## #2026-04-18-01 | dev 启动失败：instrumentation warmupUgHeadless 不是函数
- 现象：
  - 执行 `npm run dev` 时，Next 编译 `instrumentation` 后报错：`warmupUgHeadless is not a function`，导致项目无法启动
- 原因：
  - instrumentation 的动态导入在某些打包/互操作模式下只暴露 `default` 导出，直接解构具名导出得到 `undefined`
- 方案：
  关键：`instrumentation.ts` 兼容从 `module.warmupUgHeadless` 或 `module.default.warmupUgHeadless` 取函数；`lib/server/ugSimulateFetch.ts` 补齐 `default` 导出对象
- 结果：已修复（dev server 可正常启动）

## #2026-04-18-02 | 打印指法图汇总区关闭卡片背景后仍有占位与阴影，首横按强调不生效
- 现象：
  - 关闭“显示和弦卡片背景”后仍能看到每个和弦图背后有透明占位块与阴影残留，导致调节间距像在调“背景块间距”而不是图本体
  - Diagram Lab 的“首个横按加粗”在打印页看不到
- 原因：
  - 汇总区卡片容器固定高度（SVG 高 + card 高）仍在占位，即使背景透明也会留下空白
  - 首横按强调只在 Diagram Lab 本地渲染链路里做了增强，live-sync payload 与打印页消费未覆盖该开关
- 方案：
  关键：`ChordDiagramSummary.tsx` 增加 plain mode（cardEnabled=false）并在 CSS 中清空卡片占位（高度/内边距/阴影/标题+底部区）；抽离 `applyFirstBarreEmphasis()` 并同步到 live-sync payload，由打印页消费后应用到汇总区 diagram settings
- 结果：已修复（纯图模式不再有卡片占位；首横按强调可在 Diagram Lab 与打印侧栏调整并同步生效）

## #2026-04-18-03 | Diagram Lab 自定义谱面文本编辑不生效，仍显示少量和弦
- 现象：
  - 在 `/diagram-lab` 编辑“谱面文本”后，打开打印页 `打印 · 打印仿真 · 参数实验室` 仍然只看到少量（如 6 个）和弦
- 原因：
  - `diagram-lab:v1` 本地存储里历史 `visibleCount` 仍为 6，覆盖新的默认值导致和弦池偏小
  - 自定义谱面文本需要额外勾选开关才生效，容易“只编辑但忘记启用”
- 方案：
  关键：`mergeDiagramLabState()` 对 `visibleCount` 做最低值迁移（>=20）；编辑 textarea 时自动开启 `useRawTextOverride`，并在 `DiagramLabPage` 中当文本非空时优先使用
- 结果：已修复（刷新后默认更多和弦；编辑文本会立即联动打印页）

## #2026-04-19-01 | 打印汇总把位字号与 Diagram Lab 主参数脱节；≥7 列换行撑出纸外
- 现象：
  - 调整「把位与标记」里的把位字号后，正式打印预览几乎不变
  - 每行列数 ≥7 时后续卡片向右挤出、甚至超出页面
- 原因：
  - live-sync 与速览渲染用 `summaryFretLabelFontSize` 覆盖 `chordSettings.fretLabelFontSize`
  - `grid-template-columns: repeat(n, minmax(cardMin, 1fr))` 在列数多时最小宽度之和超过页宽
- 方案：
  关键：`diagramLabPrintSync.ts`、`DiagramLabPage.tsx`、`DiagramParamPanel.tsx`、`app/globals.css`、`StylePanel.tsx`（把位字号滑块下限）
- 结果：已修复（待用户在 `/print` 验证多列与把位字号）

## #2026-04-19-02 | 打印汇总指法图：图宽无效、图高误像调间距、标题/变体与图间距不可调
- 现象：侧栏「图宽」无效；调「图高度」更像在拉开和弦名与图；无法单独调标题区、变体按钮与图的距离
- 原因：`--chord-diagram-summary-svg-w` 未参与 SVG 规则；卡片总高写成 `svg-h+card-h` 且 SVG 仅 `max-height` 导致纵向留白错位；标题/底部间距写死为 1px
- 方案：图区固定高度占位 + `max-width:min(100%,--svg-w)`；`--card-h` 改为 footer 下边距作底部留白；新增 `--title-gap`/`--footer-gap` 与侧栏、live-sync、实验室面板联动；Vitest 覆盖归一化与 payload
- 结果：已修复（待 `/print` 与 `lab_sync` 回归）

## #2026-04-19-03 | 把位字号拉满仍极小：svguitar 在固定画布内递归缩小把位文字
- 现象：
  - 调节「把位字号」有变化，但即使调到上限，高把位和弦的 `Nfr` 仍肉眼难辨
- 原因：
  - svguitar 使用固定 `viewBox` 宽度 400；`drawPosition` 在竖向布局下若 `x + textWidth > 400` 则把字号每次乘 `0.9` 递归缩小直到塞进画布
  - 右侧把位标签可用水平空间约为 `sidePadding * 400 - padding`，当 `sidePadding` 较小（如实验室/打印汇总里的紧凑预设 0.11）时，留给 `Nfr` 的宽度只有约三十余个用户单位，任何较大字号都会被压扁
- 方案：
  - 新增 `lib/svguitar/fretLabelReadability.ts`：在存在高把位标签时，按目标字号自动提高 `sidePadding` 下限，为把位文字腾出边距（必要时略缩琴颈宽度）
  - `SvguitarChordDiagram` 合并设置时应用该补丁，并移除发往本机 7530 端口的调试 `fetch`
- 结果：已修复（待用户在 `/diagram-lab` 与 `/print` 用高把位和弦验证）
