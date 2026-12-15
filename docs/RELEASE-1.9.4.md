# HarborGit 1.9.4 · 冲突差异高亮

在工作区点击冲突文件右侧的“解决冲突”，或在合并、改动恢复的提示中点击“处理冲突文件”。编辑器并排显示当前块的两侧内容，标出结果行号，并加深显示同行中不同的字符。

- 用“上一处”和“下一处”切换未处理的冲突块。
- “取左侧此处”和“取右侧此处”只修改当前块，可撤销最近一次取用。
- 合并结果可以继续手动编辑。需要更多上下文时，展开完整版本和共同祖先。
- 检查所有结果后，点击“保存合并结果并暂存”。恢复本地改动时，还需在工作区结束恢复。

逐块处理使用 Git 已写入工作区的文本冲突标记。无行内标记的冲突可以对照完整版本。二进制及超出编辑上限的文件保留整文件取用。

## IDEA 参考依据

REA 对本机 IDEA 2026.1.3 的 `intellij.platform.diff.impl.jar` 验证了归档身份与合并查看器成员。归档证据包括 `ev_509f59f415a16d7fadd314886eccb5f237a15088260508e3e34f0cc62bf4c6f3`，选定类清单为 `ev_2bf633cc8f48659bdd7a0e53611bf2626c2144427fa0ed1b3fa45756e40f0302`。[REA 证据包](evidence/conflict-viewer-2026-12-11/rea-viewer-bundle.json)

JVM 字节码使用 JDK 的 javap 检查。静态结果显示 IDEA 按行区间和行内差异标色，支持在未解决块之间导航，并将选择的内容应用到结果区。[方法与偏移](evidence/conflict-viewer-2026-12-11/idea/IDEA-FINDINGS.md)

HarborGit 独立实现了逐块对照和导航。取用一侧会替换当前整个冲突块，两侧需要组合时可编辑结果。界面以 Git 工作区中的现有冲突块为准。

## 验证

[冲突块解析用例](verification-v1.9.4-conflicts.txt) · [打包版界面验证](verification-v1.9.4-conflict-ui.json) · [构建](verification-v1.9.4-build.txt) · [安装包校验](verification-v1.9.4-update-metadata.json)
