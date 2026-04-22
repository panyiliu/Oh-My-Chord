# 问题与修复记录

> 由 AI 自动维护，每个条目有唯一 ID，changelog 通过 ID 引用

---

（记录从此开始）

## #2026-04-22-01 | Next 15 打印路由 params 同步访问告警
- 现象：
  - 访问 `/print/[songId]` 时，控制台出现 `params should be awaited` 的服务端错误提示。
  - 虽然页面可渲染，但该错误会污染自测结果并掩盖真实回归信号。
- 原因：
  - `app/print/[songId]/page.tsx` 里直接同步读取 `params.songId`，不符合当前 Next 动态路由参数访问约束。
- 方案：
  - 关键：`app/print/[songId]/page.tsx`
  - 页面组件改为 `async`，并先 `await params` 后再解构 `songId` 传给 `SongPrintShell`。
- 结果：已修复（浏览器复测打印页默认/关闭兜底两种 URL，未再出现该错误）

## #2026-04-21-07 | 打印预览不应出现变体左右按钮
- 现象：
  - 打印预览页面中，指法图变体左右切换按钮属于交互调参控件，不应在预览/打印语境中出现。
- 原因：
  - 汇总区 footer 默认渲染变体导航控件，打印预览路由未做场景化隐藏。
- 方案：
  - 关键：`app/globals.css`
  - 仅在 `.chord-studio-print-route` 下隐藏 `.chord-diagram-summary-footer`，不改组件逻辑与数据流。
- 结果：已修复（定向回归通过；打印分页诊断维持 `2 -> 2`，无新增网络失败）

## #2026-04-21-06 | 预览链接过长且短链方案触发 hydration mismatch
- 现象：
  - 点击预览时地址栏携带完整 `snapshot` JSON，URL 过长，不利于可读性与稳定传输。
  - 初版短链化把 `snapshot_key` 直接用于渲染期 `href`，导致 SSR 与客户端 `href` 不一致，出现 hydration mismatch。
- 原因：
  - 旧实现将完整快照直接拼到 query string（`snapshot=...`）。
  - 渲染阶段使用随机短 token 会导致服务端与客户端输出不同。
- 方案：
  - 关键：`lib/printViewSnapshot.ts`、`components/chord-studio/SongEditorShell.tsx`、`components/chord-studio/SongPrintShell.tsx`、`lib/printViewSnapshot.test.ts`
  - 新增 `buildPrintViewHrefShort()`：点击预览时将 snapshot 写入本地存储并仅传 `snapshot_key`，不可用时回退旧参数。
  - 保留 `buildPrintViewHref()` 为稳定、可 SSR 的旧 query 形式，避免渲染阶段引入随机值。
  - 新增 `resolvePrintSnapshotPayload()`：打印页优先读 `snapshot_key`，失败时兼容 `snapshot`。
- 结果：已修复（全量测试通过；visual QA 中不再出现 hydration mismatch）

## #2026-04-21-04 | 打印第一页预留高度估算偏大导致提前翻页
- 现象：
  - 两页场景下第一页底部仍有明显空白，但正文已提前切到第二页。
  - 体感上像“第一页没铺满就分页”，且在汇总区参数变化后更明显。
- 原因：
  - 首页预留高度计算未使用实际汇总区参数（尤其 `cols`），而是按纸宽反推列数，导致行数被高估。
  - 汇总区已支持列数/间距/图高等参数化，但分页输入仍沿用旧估算模型，出现“渲染与分页双真相”。
- 方案：
  - 关键：`lib/printSummaryReserveEstimate.ts`、`components/chord-studio/ug-print/UgScore.tsx`、`lib/printSummaryReserveEstimate.test.ts`
  - 新增 `estimatePrintSummaryReservePx()`，把 `cols/svgHeight/cardGap/titleGap/footerGap/cardEnabled/navSize` 纳入同一估算口径。
  - `UgScore` 首页预留改为读取上述参数，不再仅依据纸宽推断列数。
  - 补充单测锁定回归：显式 `cols` 必须降低过度预留风险，且参数变化应驱动预留高度变化。
- 结果：已修复（本地全量 Vitest 通过；打印诊断脚本显示 `domPageContainers` 与 PDF 页数保持一致）

## #2026-04-21-02 | 把位字号放大导致缩图与中轴不齐
- 现象：
  - 把位数字字号越大，和弦图可视宽度越小，导致整体“越调越挤”。
  - 把位数字与和弦图距离偏远，缺少单独调节参数。
  - 和弦名与底部变体箭头看似居中，但与主图中心轴不一致。
- 原因：
  - 把位预留槽宽由字号动态推导，字号越大槽宽越大，主图宽度被同步扣减。
  - 标题与 footer 按整卡片宽度居中，主图按“扣掉把位槽宽”后的区域居中，三者参考系不同。
- 方案：
  - 关键：`components/chord-studio/svguitar/ChordDiagramSummary.tsx`、`app/globals.css`、`components/chord-studio/SongPrintShell.tsx`、`components/chord-studio/StylePanel.tsx`、`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`、`lib/diagramLab/diagramLabTypes.ts`、`lib/diagramLab/diagramLabPrintSync.ts`
  - 把位槽宽改为固定可调参数（默认 18px），不再随字号自动增大。
  - 新增“把位横向偏移”参数（负值更贴近和弦图）。
  - 标题与 footer 增加同等右侧槽宽补偿，统一到主图内容中轴居中。
- 结果：已修复（定向测试通过，视觉 QA 截图已生成 `align-fix-after-*` 组）

## #2026-04-21-03 | 变体按钮行在打印预览仍未与主图同轴
- 现象：
  - 用户在 `/print` 预览页观察到：和弦名称已居中，但底部变体按钮行仍偏右，和主图中轴不重合。
- 原因：
  - footer 行在实际布局中仍以卡片整体中心为基准；而主图中心受把位槽宽影响，位于更偏左的位置。
  - 虽然新增了 footer inner 容器，但中心点仍落在卡片中心，未跟随主图中心偏移。
- 方案：
  - 关键：`app/globals.css`
  - 保留 footer inner 容器并约束其有效宽度后，再按把位槽宽的半值向左平移，使其中心与主图中心一致。
  - 使用 Playwright 实测中心点（`deltaFooterToSvg`）验证修复结果。
- 结果：已修复（实测 `deltaFooterToSvg: 0`，截图组 `align-fix-v3-*` 已生成）

## #2026-04-20-06 | 打印把位字号改为独立文本层，彻底与和弦图几何解耦
- 现象：
  - 把位字号在高把位场景下不稳定：有时看不见，有时放大后仍很小
  - 历史修复在“放大 sidePadding”与“字号钳制”之间反复，导致缩图/限大/漂移问题循环出现
- 原因：
  - 把位标签仍由 svguitar 在同一 SVG 内绘制，天然受 fixed viewBox 与布局测量约束
  - 多入口可写入超大字号，缺少统一安全上限，导致不同页面表现不一致
- 方案：
  - 关键：`components/chord-studio/svguitar/ChordDiagramSummary.tsx`、`components/chord-studio/svguitar/SvguitarChordDiagram.tsx`、`app/globals.css`、`components/chord-studio/SongPrintShell.tsx`、`components/chord-studio/StylePanel.tsx`、`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`、`lib/diagramLab/diagramLabPrintSync.ts`
  - 在汇总区新增外部把位标签层（`position` 独立文本），并在该场景强制关闭 svguitar 内置把位标签
  - 把位字号统一做渲染层安全钳制（8~120），同时 UI 上限与 live-sync 一致
  - 保持和弦图渲染区域尺寸稳定，确保放大把位字号不再挤压主图
- 结果：已修复（单测通过 + Playwright 视觉脚本通过，专项报告显示放大到 120 时预览主图外框尺寸无变化）

## #2026-04-20-05 | 变体箭头无交互动效 + 把位字号被上限锁死
- 现象：
  - 打印汇总区变体箭头按钮 hover / click 时没有明显动态反馈
  - 把位字号参数调大后，渲染层仍将字号压回较小值，无法继续放大
- 原因：
  - 箭头按钮样式缺少 hover/active/focus 过渡定义
  - `patchChordSettingsForFretLabelReadability()` 对 `fretLabelFontSize` 做了硬钳制
- 方案：
  关键：`app/globals.css`、`lib/svguitar/fretLabelReadability.ts`、`components/chord-studio/StylePanel.tsx`、`components/chord-studio/diagram-lab/DiagramParamPanel.tsx`
  - 为打印汇总与实验室箭头按钮新增 hover/active/focus 动效
  - 移除把位字号硬钳制，让字号参数直接生效
  - 放开 UI 上限到 220，允许大幅调大
- 结果：已修复（定向单测通过，Playwright 视觉验收已生成截图与报告）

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

## #2026-04-21-01 | 打印汇总中轴不稳与把位标签锚点漂移
- 现象：
  - 和弦名在上、主图居中、变体按钮在下时，三者视觉上并未围绕同一中轴，尤其 plain 模式下底部按钮“贴底”导致上下不对称。
  - 把位字号放大/缩小时，标签与第一品区域的水平关系不稳定，且与主图右侧距离偏大。
- 原因：
  - plain 模式中 footer 使用绝对定位，布局基准从“主图容器中心”变为“卡片底边”，打破标题/主图/按钮的对称排布。
  - 把位标签 lane 宽度与字号线性系数偏大，且垂直锚点使用较激进的 `-0.3 * svg-h` 位移，导致缩放观感漂移。
- 方案：
  - 关键：`app/globals.css`、`components/chord-studio/svguitar/ChordDiagramSummary.tsx`
  - plain 模式改为三行 grid（标题/主图/底部），footer 回归正常文档流，不再绝对定位占位。
  - 把位 lane 宽度改为更保守公式（收紧主图与标签间距），标签锚点改为固定比例位置并保持 `translateY(-50%)`。
- 结果：已修复（本地 visual QA `changelog-after-*` 截图完成；控制台仅剩既有 debug ingest 连接拒绝告警）。

## #2026-04-21-05 | 批量删除未命名曲谱
- 现象：
  - 曲库中存在大量标题为“未命名/Untitled/空标题”的曲谱，需要一次性清理。
- 原因：
  - 新建空歌或未重命名保存后，积累了未命名记录。
- 方案：
  - 关键：通过 Prisma 直接读取当前曲谱表（`scoreRecord` 或兼容 `songRecord`），按标题规则批量删除记录，并同步删除 `data/scores/*.json` 对应文件。
  - 判定规则：标题 trim 后为 `""`、`"未命名"`、`"untitled"`。
- 结果：已修复（共命中并删除 23 条；复核剩余未命名为 0）。

## #2026-04-22-02 | 打印分页阶段 3 执行：多页 zoom 降级 + pageRanges 默认关闭 + 单页兜底保留结论
- 现象：
  - 打印分页仍依赖三类兜底，阶段 3 需要继续“按证据下线”且每步必须可回滚、可对账。
- 原因：
  - 多页临界依赖 `beforeprint zoom`，单页临界依赖 `height:auto` 特判，导出端 `pageRanges` 作为可选硬兜底仍有价值。
- 方案：
  - 关键：`components/chord-studio/SongPrintShell.tsx`、`app/api/export-pdf/route.ts`
  - `beforeprint zoom` 降级为仅多页触发（单页不再应用）
  - 导出 `pageRanges` 默认关闭（请求未传时按 false），同时保留开关回滚
  - 单页 `height:auto` 通过基准矩阵确认“暂不可下线”，补充阶段结论文档并新增回归矩阵脚本 `scripts/debug-print-stage3-matrix.mjs`
- 结果：已修复/已落盘（阶段 3 三项均完成执行结论，证据已写入 `optimizations/print-pagination/artifacts/`）

## #2026-04-22-03 | /print 路由 hydration mismatch（服务端“载入曲库…”与客户端实际页面不一致）
- 现象：
  - 访问 `/print/[songId]` 偶发出现 Recoverable Error：`Hydration failed because the server rendered HTML didn't match the client`
  - 报错对比显示：服务端输出“载入曲库…”占位，客户端首帧直接渲染完整打印页头部
- 原因：
  - `SongPrintShell` 首屏渲染依赖客户端状态（store loaded / query 状态），导致 SSR 与客户端首次渲染分支不一致
- 方案：
  - 关键：`components/chord-studio/SongPrintShell.tsx`
  - 新增 `clientHydrated` 门控：首帧统一按未就绪渲染，待 `useEffect` 后再依据真实客户端状态切换内容
- 结果：已修复（SSR/CSR 首帧分支一致，避免 hydration mismatch）

## #2026-04-22-04 | 导出PDF按钮失效：snapshot 超长导致 printUrl 不可用；改为 snapshot_key 并在服务端注入
- 现象：
  - `/print/*` 点击「导出PDF」失败，`/api/export-pdf` 可能返回 4xx/5xx
  - 长谱面更易复现
- 原因：
  - 导出 payload 使用 `buildPrintViewHref()` 将 `snapshot`（含 rawText）全量塞进 query，导致 URL 过长或不稳定
  - 导出服务端需要一个可复现的 printUrl，且有长度/同源校验
- 方案：
  - 关键：`components/chord-studio/SongPrintShell.tsx`、`app/api/export-pdf/route.ts`
  - 客户端导出 `printUrl` 改为 `buildPrintViewHrefShort()`（优先 `snapshot_key`）
  - 服务端导出检测 `snapshot_key` 后，使用 `page.addInitScript` 预写 localStorage（`print-snapshot:v2:<token>`），让 `/print` 在导出环境也能还原 snapshot
  - 补充导出链路脚本验证：`scripts/debug-export-snapshot-key.mjs`
- 结果：已修复（脚本验证导出 200 且 PDF 可解析；打印页浏览器健康检查无新增报错）

## #2026-04-22-05 | /print 调试噪声请求污染 QA + 首屏门控重复导致稳定性风险
- 现象：
  - `/print` 路由 browser QA 中长期出现 `127.0.0.1:7530/ingest/*` 噪声请求，干扰 network 健康判读
  - dev 场景下偶发 hydration mismatch 日志，首屏门控逻辑存在双状态重复
- 原因：
  - 打印链路残留多处历史调试 ingest `fetch`
  - `SongPrintShell` 同时维护 `clientHydrated` 与 `isHydrated` 两套首屏门控，逻辑冗余
- 方案：
  - 关键：
    - `components/chord-studio/SongPrintShell.tsx`
    - `components/chord-studio/ChordScoreSheet.tsx`
    - `components/chord-studio/ug-print/UgScore.tsx`
    - `components/chord-studio/StylePanel.tsx`
    - `lib/chordCollection/client.ts`
  - 删除打印链路内 7530 ingest 调试上报
  - 将 `/print` 首屏门控收敛为单一 `hasMounted` 分支，SSR/CSR 首帧一致
- 结果：已修复（browser QA 中 ingest 噪声消失；本轮未再复现 hydration mismatch）

## #2026-04-22-06 | 打印分页回归门禁偶发“假失败”：矩阵日志追加导致 gate 混入历史超时记录
- 现象：
  - 运行打印分页回归后，`DOM vs PDF` 门禁摘要在 `default` 场景里偶发出现 `ok=0` 的条目（字段为空），看起来像回归失败。
  - 实际原因是门禁解析到了历史运行遗留的超时/失败记录（例如指向旧端口的 `page.goto timeout`），与本次运行混在同一个 NDJSON 文件里。
- 原因：
  - `scripts/debug-print-stage3-matrix.mjs` 固定向同一个 `debug-print-stage3-matrix.log` 追加写入，不会在每次运行前清空。
  - `scripts/print-pagination-gate.mjs` 虽会按 `(scenario,songId)` 取最新记录，但当历史失败记录时间戳更新更晚时，会覆盖本次成功记录，导致“假失败”。
- 方案：
  - 关键：`scripts/debug-print-stage3-matrix.mjs`、`scripts/print-regression.mjs`
  - matrix 支持 `MATRIX_LOG_PATH` 并默认在运行前 truncate（`MATRIX_LOG_TRUNCATE=1`）。
  - 一键回归 runner 默认写入按时间戳命名的新矩阵日志，并把该路径传给 gate，彻底隔离历史记录。
- 结果：已修复（同一环境重复运行 `print:regress`，`default` 场景不再出现历史超时导致的 `ok=0` 假失败）

## #2026-04-22-07 | /print 打印预览与导出链路分叉导致页数认知不一致
- 现象：
  - 同一页面会出现“打印预览页数”与“导出 PDF 页数”认知不一致，问题在系统打印管线下难以稳定复现和回归。
  - `/print` 顶栏「打印预览」走 `window.print()`，而「导出 PDF」走 `/api/export-pdf`，两条链路行为差异较大。
- 原因：
  - `window.print()` 依赖浏览器 + OS 打印管线，受驱动与环境影响；
  - 导出走 Playwright 服务端渲染，链路可控且可自动化；
  - 双链路并存导致“同入口下的分页真相不唯一”。
- 方案：
  - 关键：`components/chord-studio/SongPrintShell.tsx`
  - 将「打印预览」改为调用 `/api/export-pdf` 后打开 PDF 预览；
  - 将「导出 PDF」与「打印预览」统一到 `requestProfessionalPdf(mode)`；
  - 两按钮共享 payload 与互斥 loading 状态，避免并发导出。
- 结果：已修复（按钮点击实测均命中 `POST /api/export-pdf 200`；目标样本 `DOM=14 / PDF=14`；交付记录见 `optimizations/print-pagination/artifacts/2026-04-22-print-single-path-via-pdf.md`）

## #2026-04-22-08 | strict v2：启用和弦汇总时首页 `page-container` 内容溢出（delta≈35px）
- 现象：
  - `print:gate:layout` 在 strict v2 基准 `71da3dee-1691-4440-a835-914bcc67ff3e` 上稳定报 `container-bottom-overflow delta≈35px`（仅在启用和弦汇总样式断言覆盖时出现）。
- 原因：
  - `UgScore` 的首页“汇总区预留高度”来自 `estimatePrintSummaryReservePx()`；该估算在 print-media + SVG 渲染场景下对像素取整与载入时序偏乐观，导致分页仍按 2 页排布但首页实际 DOM 轻微越界。
- 方案：
  - 关键：`lib/printSummaryReserveEstimate.ts`
  - 将 `estimatePrintSummaryReservePx()` 的安全余量从 6px 提升到 48px，覆盖 Chromium 打印介质下的取整与 SVG 抖动，避免首页容器溢出。
- 结果：
  - 已修复：`print:gate:layout` 不再报溢出，`print:regress` 全链路通过（dom-vs-pdf / tail-blank / layout-assertions）。

## #2026-04-22-09 | 打印预览/导出 PDF 指法图消失：export 的 printUrl 未携带 showChordDiagrams 状态
- 现象：
  - 在页面内预览（/print 页面本身）开启“指法图”后可以看到汇总区
  - 点击「打印预览」（打开 PDF）或「导出PDF」后，生成的 PDF 中指法图汇总区消失
- 原因：
  - 2026-04-22 将 `/print` 顶栏「打印预览/导出PDF」统一走 `/api/export-pdf`（Playwright 新上下文）后，PDF 渲染完全依赖 `payload.printUrl` 打开 `/print/*`
  - `printUrl` 构建函数 `buildPrintViewHrefShort()` / `buildPrintViewHref()` 未包含“是否显示指法图”的开关参数，导致导出环境中 `/print/*` 按默认值关闭指法图渲染
- 方案：
  - 关键：`lib/printViewSnapshot.ts`、`components/chord-studio/SongPrintShell.tsx`
  - 在 `PrintViewState` 中新增 `showChordDiagrams`，并将其编码为 `/print/*` query：`show_chords=1|0`
  - `/print` 端在首次解析 URL 时消费 `show_chords`，并在 export payload 生成 `printUrl` 时携带当前 `printShowChordDiagrams`
  - 同步补齐所有 `buildPrintViewHref*` 调用点与单测，固化 query contract
- 结果：已修复（`npm test` 全量通过；Playwright 导出链路可复现指法图显示状态）

## #2026-04-22-10 | 指法图大小不一致：预览（Diagram Lab）与打印预览/导出 PDF 缩放契约分叉 + 导出未在 print media settle
- 现象：
  - 在“预览”（Diagram Lab）中看到的指法图大小/占用比例，与 `/print` 打印预览与导出 PDF 中的指法图不一致。
- 原因：
  - 同一套 `SvguitarChordDiagram` 输出在不同入口使用了不同的外层 CSS 缩放规则：
    - `/print` 汇总区使用“容器固定高 + svg 100% 填充”（尺寸由 `--chord-diagram-summary-svg-h/w` 约束）。
    - Diagram Lab 使用 `height:auto/width:auto` 等比策略，导致视觉尺度随容器宽高约束变化而漂移。
  - 导出链路 `page.pdf()` 虽切换到 print media，但在早期版本中是“先 settle（screen）后 emulate print”，导致 print media 下的尺寸变更不一定触发重排/重绘，放大差异。
- 方案：
  - 关键：
    - `app/globals.css`：Diagram Lab 预览与 summary 的 SVG 规则改为“容器定高 + svg 100% 填充”，与 `/print` 汇总区同一缩放契约。
    - `app/api/export-pdf/route.ts`：导出 PDF 改为先 `emulateMedia(print)` 再 `waitForPrintLayoutSettled()`，确保在 print media 下完成布局稳定。
- 结果：
  - 已修复：同一参数下 Diagram Lab 与 `/print` 的指法图视觉尺度一致性显著提升；`npm test` 与 `npm run print:regress` 通过。
