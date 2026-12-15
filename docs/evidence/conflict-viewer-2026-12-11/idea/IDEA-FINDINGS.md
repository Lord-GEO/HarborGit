# IDEA 文本合并界面：块高亮、导航、左右应用

2026-12-11，只读静态调查。目标为用户已定位的 IntelliJ IDEA 2026.1.3，IU-261.25134.95。无 UI 操作、用户仓库写入、远端操作或应用实现修改。本子任务没有调用或改变 REA 会话；REA archive Evidence 由根调查管理。

## 身份、方法与证据边界

| Artifact | 大小 | SHA-256 |
| --- | ---: | --- |
| D:\Program Files\JetBrains\IntelliJ IDEA 2026.1.3\lib\intellij.platform.diff.impl.jar | 5648575 | 637e677cbeb1eb77e11dfacd7450e1cd71730aa308b28c7a63ada00dbffad5a6 |
| 同目录 intellij.platform.diff.jar | 799060 | d95aa9122d6a56a429c0200a9dbe081e1345de394c955c114ed3a45f3d9ef3a9 |
| 安装根 product-info.json | 318165 | e9a2991b80daa74db21daecf5c92a8a2590ed248484ae0b3b36ca621488fb2c1 |

[source-identities.json](source-identities.json) 保存当前读取身份；[javap-provenance.json](javap-provenance.json) 保存 19 个 class 的 member SHA-256、JAR、javap 命令数组和输出 SHA-256。使用本机 Zulu JDK javap 21.0.11，见 [tool-identity.json](tool-identity.json)。[collect.py](collect.py) 可重复读取匹配 artifact，复用匹配输出，不执行 IDEA 或加载其 class。

本报告所有 `+N` 是指定方法中十进制 JVM 指令偏移，并非源码行或 JAR 字节偏移。REA 既有 JVM class 不支持边界见 [之前的明确失败记录](../../rea-class-format-limitation.json)，本轮不重复失败探测；javap 输出为反汇编，不是原始源码。以下标“已确认”仅指静态调用/状态构造；没有伪称观察了用户电脑上的实际合并交互。

## 已确认：三个编辑区与冲突块

1. [TextMergeViewer.Companion](javap/com.intellij.diff.merge.TextMergeViewer$Companion.txt) 的 getDiffContents +11…+35 取左输入、右输入及 getOutputContent；+52…+71 组成 **左输入、输出、右输入**。getDiffContentTitles +21…+30 将中间标题改为 `merge.version.title.merged.result`。因此显示层使用 ThreeSide.BASE 槽位表示结果，不能把界面中间内容误说成只读祖先版本。
2. [TextMergeViewer](javap/com.intellij.diff.merge.TextMergeViewer.txt) createMergeThreesideViewer +42…+67 设置 `FORCE_READ_ONLY_CONTENTS = [true,false,true]`。loadThreeSideViewer +168…+208 创建 MergeConflictModel 和 MergeThreesideViewer（已有 iterative model 时复用）。
3. [MergeConflictModel](javap/com.intellij.diff.merge.MergeConflictModel.txt) initWithData +4 取 MergeLineFragment 列表；+109…+131 关联冲突类型和 metadata；+155、+164、+173 生成结果行区间、resultModel.setChanges 和 TextMergeChange 列表。并非只依据某个整文件布尔“冲突中”状态。
4. [TextMergeChange](javap/com.intellij.diff.merge.TextMergeChange.txt) 保存 index、fragment、model、左右 resolved 数组和 isOnesideAppliedConflict。getStartLine/getEndLine 在 BASE 槽位 +14 返回动态结果起止行；左右 +23 调用 fragment 起止行。getResultStartLine/getResultEndLine +8 通过 model 跟踪结果区间。结果编辑会有独立行区间，不能把源文件行号直接用于结果定位。

资源 [resource-excerpts.json](resource-excerpts.json) 保存 DiffBundle.properties 原始 member hash 和原行号，包括结果标题、Accept/Ignore、非冲突应用、Merge 状态和下一处/上一处等文字。没有据文字独立推断下面的实现。

## 已确认：高亮和导航

| 问题 | 已确认静态链与位置 |
| --- | --- |
| 如何为每个块安装展示？ | [MergeThreesideViewer](javap/com.intellij.diff.merge.MergeThreesideViewer.txt) apply +38…+47 遍历全部 change；lambda$apply$14 +7 创建对应 ThreesideMergeHighlighters，+17 存入 map。 |
| 块怎样高亮？ | [ThreesideMergeHighlighters](javap/com.intellij.diff.merge.ThreesideMergeHighlighters.txt) 构造 +29 调父 DiffViewerHighlighters，+44 reinstallAll；reinstallAll +1…+20 重装行/内层高亮及操作、重绘分隔条。 |
| 具体画哪些范围？ | [DiffViewerHighlighters](javap/com.intellij.diff.tools.simple.DiffViewerHighlighters.txt) createHighlighter +18 取得 TextDiffType，+27/+37 取得该侧起止行，+128 构造 LineHighlighterBuilder；+133/+138 传入 ignored/resolved 状态，+161 done。createInnerHighlighter +5 跳过已解决侧，+25 取得 inner fragments，+76 计算块起点，+118…+131 加上内部偏移，+154 调 createInlineHighlighter。它同时有行块和块内文字高亮，不只展示冲突计数。 |
| 冲突导航入口？ | [ThreesideTextDiffViewerEx](javap/com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx.txt) 构造 +80/+92 创建 difference/conflict 两种 iterable；+196…+223 注册 PrevConflictAction/NextConflictAction。 |
| 下一处/上一处走哪里？ | [NextConflictAction](javap/com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx$NextConflictAction.txt) 构造 +10 copyFrom `Diff.NextConflict`，actionPerformed +15 canGoNext、+31 goNext；[PrevConflictAction](javap/com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx$PrevConflictAction.txt) 对称 `Diff.PreviousConflict`、canGoPrev、goPrev。准确注册名以其文件为准，未假定当前键盘映射。 |
| 导航是否跳过已解决块？ | [MergeThreesideViewer](javap/com.intellij.diff.merge.MergeThreesideViewer.txt) getChanges +4 返回 model.getUnresolvedChanges；[MyPrevNextConflictIterable](javap/com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx$MyPrevNextConflictIterable.txt) getChanges +4/+14 获取该列表并 filter，lambda$getChanges$0 +1 只保留 isConflict。 |
| 如何定位三个区？ | [MyPrevNextDifferenceIterable](javap/com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx$MyPrevNextDifferenceIterable.txt) getStartLine/getEndLine +16 取当前侧范围，scrollToChange +14 调 doScrollToChange(change,true)。父 [ThreesideTextDiffViewerEx](javap/com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx.txt) doScrollToChange(change,boolean) +39/+50 取三个区起止行，+64 分别 moveCaret，+85 调 ThreesideSyncScrollSupport.makeVisible。 |
| 完成后如何更新？ | MergeThreesideViewer.onMergeEvent +25/+67 更新高亮，+87 重装对应 change 高亮，+98 调内部 rediff，+109 postInstallHighlighters；onChangeResolved +10 检测完全解决，+18 onChangeRemoved 更新计数/导航。 |

没有继续解析主题色资源和实际渲染器配色，因此本轮确认“按 TextDiffType、行/文字范围和 resolved 状态绘制高亮”，**不声称固定 RGB、某主题固定红/绿或像素完全相同**。

另有 [NavigateToChangeMarkerAction](javap/com.intellij.diff.merge.NavigateToChangeMarkerAction.txt)：按 `VcsShowNextChangeMarker/VcsShowPrevChangeMarker` 对结果区 line status tracker 导航，+56/+70 取 next/prev range。它的 update +17 受 isEnableLstGutterMarkersInMerge 设置控制；这条是行状态标记导航，与上面 Diff.NextConflict 的冲突块导航有不同数据源，不能混为一条。

## 已确认：按侧应用和忽略

| 入口 → 状态/命令 → 结果 | 证据位置 |
| --- | --- |
| 每块左右两侧分别有 APPLY、IGNORE；已解决的该侧不再创建操作。Gutter 位于该侧块起始行。 | ThreesideMergeHighlighters.installOperations +21…+69 创建 LEFT/RIGHT APPLY/IGNORE；createOperation +5/+8 检查 resolved，+37/+40 将 startLine 转编辑器 offset，+63 创建 gutter operation。 |
| Accept 图标选择基于是否已应用一侧，使用普通箭头或向下箭头，并显示 Accept 文案。 | 同类 createApplyRenderer +5 判断该侧 resolved，+17 读取 isOnesideAppliedConflict，+24/+31 选择 arrowDown/arrow，+53 取 Accept 文案，+79 生成点击 renderer。 |
| 接受单块 → 可撤销编辑命令 → 模型替换。 | 同类 createApplyRenderer$lambda$0 +38 executeMergeCommand，lambda$0$0 +10 replaceSingleChange；MergeThreesideViewer.replaceSingleChange +28 replaceChanges，replaceChanges +50 processChangesAndTransferData；lambda$replaceChanges$27 +13 最终调用 model.replaceChange(index,side,boolean)。 |
| 从编辑器选择块也可按侧接受。 | [ApplySelectedChangesActionBase](javap/com.intellij.diff.merge.ApplySelectedChangesActionBase.txt) actionPerformed +28 识别编辑区、+40 取选择块、+121 executeMergeCommand；[ApplySelectedChangesAction](javap/com.intellij.diff.merge.ApplySelectedChangesAction.txt) 构造 +31/+33 为 Diff.ApplyLeftSide/Diff.ApplyRightSide，apply +25 replaceChanges(changes,side,false)。isEnabled +11 只允许该侧尚未 resolved。 |
| 替换按该侧块的行区间读取；不会自动替换整个文件。 | MergeConflictModel.replaceChange +17 跳过已 resolved 的该侧；+90/+99 取该侧起止行，+110 getLines，+187 或 +263 resultModel.replaceChange。 |
| 可接受两侧，但有独立状态和追加语义。 | 同方法 +127 判断 isConflict，+135 判断 isOnesideAppliedConflict；首次 +187 replaceChange，再次 +170 appendChange。+204…+246 依传入布尔标志及另一侧是否空区间，选择整块 markChangeResolved，或 markOnesideAppliedConflict 并仅标记本侧 resolved。这不是“一次普通左箭头必然代表整块彻底解决”的静态保证。 |
| 忽略单侧改变状态，不拷贝此侧文本。 | ThreesideMergeHighlighters.createIgnoreRenderer$lambda$0 +38 executeMergeCommand；lambda$0$0 +16 model.ignoreChange。MergeConflictModel.ignoreChange +16…+42，非冲突/传入完成标志时标整块解决，否则标该侧解决；该方法无 replace/append 文本调用。 |
| 应用到结果，后续坐标和高亮更新。 | [MergeModelBase](javap/com.intellij.diff.merge.MergeModelBase.txt) replaceChange +39 按结果块起止行调用 DiffUtil.applyModification；appendChange +40 将结果块终点同时作为起止行插入内容，+59 更新后续坐标。MergeConflictModel 发 ChangeSideResolved/ChangeResolved/ChangeProcessed 等事件，viewer 接续上节的高亮与计数更新链。 |

上述动作是编辑合并结果 Document 的内部调用。本轮未发现或声称 gutter 点击直接运行某条 Git CLI 命令；实际保存文件/标记 Git 解决属于上层 MergeRequest 回调和 Git merge provider，根调查有另一条证据链。也没有动态测试本机不同 Ctrl/Alt/Shift 组合，因此不将 renderer 传入布尔标志猜测成特定快捷键。

## 推断、设计可借鉴内容和未确认项

**推断/交互设计启发：** 使用每个冲突的稳定 ID、源/结果行范围、当前选中块、剩余未解决列表，可以提供块高亮、上一处/下一处和按侧选择。HarborGit 可独立设计全块“保留左/右/双方”、显式选择和不同配色；这些若由自己实现，应注明与 IDEA 的普通逐侧接受/忽略流程并非每一步相同。

**尚未确认：** 本轮没有屏幕截图或运行跟踪；没有证明用户当前 UI 菜单是否显示、特定键位、主题配色、自动滚动动画和插件扩展分支。没有扩大到二进制冲突、AI/语言解析自动合并的内部算法，也没有将缺少 Git 冲突标记文本的文件当成普通文本冲突处理。这是针对高亮、导航和逐侧应用的聚焦静态链。

**核对项：** 高亮已回答；冲突块/普通差异导航已回答；逐侧 apply/ignore 的内部状态与文本修改已回答。Artifact/member/output hash 和本目录链接验证结果见 [verification.json](verification.json)，输出清单见 [file-manifest.json](file-manifest.json)。根报告另附 REA Evidence ID；本子任务不伪造新的 REA Evidence ID。

