# 问题与修复记录

> 由 AI 自动维护，每个条目有唯一 ID，changelog 通过 ID 引用

---

（记录从此开始）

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
