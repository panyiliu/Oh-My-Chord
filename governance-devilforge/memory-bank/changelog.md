# 变更日志

> 由 AI 自动维护，修复类条目引用 fix-log 获取详情

---

## 2026-04-17
- [chore] 建立 `governance-devilforge` 治理目录
  文件：`governance-devilforge/*`
- [新增] 打印指法图汇总区（SVGuitar）与打印页布局联动
  文件：`app/print/*`，关键：`ChordDiagramSummary` 组件
- [新增] 打印指法库接入 chord-collection 完整和弦库
  文件：`app/api/chord-collection/route.ts`，关键：`chords.complete.json`
- [新增] 打印页和弦变体切换与临时参数菜单
  文件：`app/print/*`，关键：`VariantSelector`、`TempParamsMenu`
- [修复] 打印指法图文本信息干扰阅读 → 详见 fix-log #2026-04-17-01
  文件：`app/print/*`
- [修改] 打印和弦库路径切换
  文件：`app/api/chord-collection/route.ts`

## 2026-04-16
- [新增] 用户认证双模式（JWT + Session）
  文件：`auth/*`，关键：`NextAuth` + `JWT` 策略切换
- [修复] 布局偏移 → 详见 fix-log #2026-04-16-06
  文件：`components/*`
- [重构] 编辑器预览/打印入口统一，按钮与图标系统统一
  文件：`components/*`, `app/*`，关键：`PrintButton`、`PreviewButton` 合并
- [修复] 复制选择器裁剪 → 详见 fix-log #2026-04-16-01
  文件：`components/CopyPicker.tsx`
- [修复] 空白新歌错误保存 → 详见 fix-log #2026-04-16-02
  文件：`app/editor/*`
- [修复] 打印预览尾页空白 → 详见 fix-log #2026-04-16-03
  文件：`app/print/*`
- [修复] 预览样式与加粗不一致 → 详见 fix-log #2026-04-16-04
  文件：`components/Editor.tsx`
- [修复] UG 二次解析误判 → 详见 fix-log #2026-04-16-05
  文件：`lib/ug-parser.ts`
- [新增] UG 来源检测与模板解析、URL/API 元数据回填链路
  文件：`app/api/fetch-from-url/route.ts`, `lib/*`，关键：`detectUGSource()`、`fillMetadata()`
- [新增] TMP raw dump 缓存与分桶
  文件：`app/api/tmp-raw-dump/*`，关键：`bucketKey` 分桶逻辑
- [重构] 治理体系切换到 Markdown-first
  文件：`.cursor/rules/*`

## 历史索引（#001-#036）

> 旧记录摘要，详细信息见 `./.cursor/rules/CHANGELOG/*.md`

| 序号 | 摘要 |
|------|------|
| #001 | 用户认证双模式 |
| #002 | 布局偏移修复 |
| #003 | 排版导出对齐 |
| #004-#011 | 编辑器/预览/打印入口统一 |
| #020 | 复制选择器裁剪修复 |
| #022 | UG 模板解析 |
| #025 | URL 元数据回填 |
| #026,#030 | TMP 缓存与分桶 |
| #027 | 空白新歌保存修复 |
| #032-#036 | 打印指法图功能 |
