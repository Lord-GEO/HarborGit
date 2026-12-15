# HarborGit

HarborGit 是基于 Electron、React 和 TypeScript 开发的 Git 图形客户端，通过本机 Git 管理代码仓库，提供 Windows 和 macOS 打包配置。

**v1.9.8 本地分支删除与恢复**。确认删除后自动处理未完全合并的分支。打开「分支管理 → 已删除分支」可查看当前 HEAD 尚未包含的提交，或恢复原分支。备份保存在本地 `refs/harborgit/deleted/` 下，恢复后移除对应备份。原上游跟踪关系需要重新设置。

**v1.9.7 同一冲突块保留两侧**。先取用任一侧，再点另一侧的箭头追加内容。只保留一侧时可点击“完成此块”。见 [使用说明](docs/RELEASE-1.9.7.md)。

**v1.9.6 无标记的冲突编辑器**：在每块旁点击箭头可直接取用一侧，中栏可手工编辑，窗口支持最大化。见 [使用说明](docs/RELEASE-1.9.6.md)。

**v1.9.5 三栏冲突编辑器**：当前侧、可编辑结果及传入侧三栏对齐，并同步纵向滚动。见 [使用说明](docs/RELEASE-1.9.5.md)。

**v1.9.4 冲突差异高亮**：按块查看冲突和结果行号，左右对照、逐块取用并手动编辑结果。见 [使用说明与 IDEA 取证](docs/RELEASE-1.9.4.md)。

**v1.9.3 拉取与合并提速**：已合入的提交跳过保存和恢复，减少合并前后的重复文件检查与 Git 调用。见 [耗时对比](docs/RELEASE-1.9.3.md)。

**v1.9.2 分支合并自动保存**：修复“合并到当前”仍被本地改动阻止的问题。本地及远程分支合并都会先保存改动，合并完成或中止后恢复；合并冲突与恢复冲突分开处理。见 [补丁说明](docs/RELEASE-1.9.2.md)。

**v1.9.1 Pull 自动保存与合并**：默认保存本地暂存、未暂存和未跟踪改动，获取并合并远程提交后恢复；分支分叉时生成合并提交，远程合并冲突与本地改动恢复冲突分步处理。见 [操作说明](docs/RELEASE-1.9.1.md) 和 [IDEA 取证与独立实现](docs/IDEA-PULL-SAVE-ANALYSIS.md)。

**v1.9.0 智能签出**：切换分支遇到本地改动覆盖保护时，可选择先保存改动、签出目标并恢复；恢复冲突进入文件处理，保留专用备份。见 [智能签出说明](docs/RELEASE-1.9.0.md) 和 [IDEA 静态分析](docs/IDEA-SMART-CHECKOUT-ANALYSIS.md)。

**v1.8.4 按勾选暂存**：勾选文件后只暂存所选文件，没有勾选时仍可全部暂存；取消暂存也遵循所选优先。新增、未跟踪文件支持勾选并暂存。见 [操作说明](docs/RELEASE-1.8.4.md)。

**v1.8.3 批量撤销**：工作区和暂存区支持勾选、多选和全选，确认文件列表后批量撤销；单文件、Diff 与批量入口统一为 IDEA 回滚图标。见 [用法与验证](docs/RELEASE-1.8.3.md)。

**v1.8.2 界面整理**：统一圆角和面板留白，精简重复说明；导航、文件列表和历史列表可拖拽调宽并记忆宽度，双击分隔线恢复默认。亮暗主题同步调整。见 [界面说明](docs/RELEASE-1.8.2.md)。

**v1.8.1 多终端**：在终端面板点击“＋ 新建终端”，同一项目可打开多个独立会话，通过标签页切换。关闭单个终端不影响其他会话；收起面板保留全部终端。见 [终端说明](docs/TERMINAL.md)。

**v1.8.0 内置终端**：点击项目左下角“终端”或按 **Ctrl + 反引号键**，直接在当前仓库运行 PowerShell / Git 命令。项目之间各自保留会话，支持 Ctrl+C、复制粘贴、清屏、调整高度和主题切换；终端修改后手动刷新 Git 界面。见 [终端说明](docs/TERMINAL.md)。

**v1.7.1 取消切换时自动刷新**：切回软件、切换项目标签页、返回已加载的历史 / 分支 / 标签页面均保留当前状态；通过右上角刷新按钮或 `Ctrl+R` 更新外部改动。首次打开仓库和 Git 操作完成后的状态更新保留，详见 [补丁说明](docs/RELEASE-1.7.1.md)。

**v1.7.0 标签管理**：在“标签管理 → 新建标签”标记当前 HEAD，或在“提交历史 → 选择提交 → 创建标签”标记指定提交；支持附注、轻量标签和选定远端的单标签推送。创建标签保留未提交改动。见 [操作指南](docs/TAGS.md) 和 [版本说明](docs/RELEASE-1.7.0.md)。

**v1.6.2 界面优化**：提高小字和 Diff 字号，调整历史行高、侧栏与间距；Windows 标题栏及系统窗口按钮随亮暗主题统一配色，修复亮色变更文件的悬停背景。“＋”紧跟项目标签，长标签溢出时保持可见。见 [界面改进与验证](docs/RELEASE-1.6.2.md)。

**v1.6.1 修复变基误拦截**：无关未跟踪空目录不再阻止开始变基；变基暂停期间产生的无关未跟踪文件，也可在继续、跳过或中止时保留。确有覆盖风险时仍会阻止，并列出冲突路径。见 [补丁说明与验证](docs/RELEASE-1.6.1.md)。

**v1.6.0 支持有未提交改动时尝试变基**：勾选“自动保存未提交改动后变基”，先保存暂存、未暂存和未跟踪文件，完成或中止后尝试恢复。若在 dev 上选择对 master 变基，会切回 dev 恢复其原改动；恢复冲突时保留备份并等待处理。见 [自动保存与恢复说明](docs/REBASE-SAVED-CHANGES.md) 和 [IDEA 静态证据](docs/IDEA-REBASE-WIP-ANALYSIS.md)。

保留 v1.5 的 [指定分支与提交变基](docs/REBASE-TO-COMMIT.md)，以及 [文件回滚、Revert、Reset](docs/HISTORY-ACTIONS.md)。旧版文档中的“变基必须先处理全部改动”限制由本版的显式自动保存选项补充；Revert 等操作的限制不变。

## 项目功能

- 查看工作区和暂存区状态、文件 Diff，完成暂存、取消暂存和提交。
- 浏览彩色提交图、分支和提交历史，管理分支、合并与冲突。
- 在独立工作区中合并已提交内容，保留原项目的未提交改动。
- 管理远程仓库地址，执行 Fetch、Pull 和 Push。
- 创建附注或轻量标签、筛选本地标签，向选定远端推送单个标签。
- 配置 AI 接口，根据暂存区改动生成提交消息。
- 支持多项目标签页、明暗主题和操作日志。
- 项目内置交互式终端，切换项目或收起面板时保留会话。
- 变基与冲突恢复；撤销文件修改、历史反向提交及三种 Reset 模式，操作前记录原提交恢复引用。
- 变基前可选择保存未提交改动；专用 WIP 引用和恢复记录持久保留，支持恢复冲突、重新打开后处理和显式放弃原暂存划分的恢复。
- Windows Setup 安装版支持检查 GitHub 正式版更新、下载进度、取消重试和确认安装；其他分发形式提供发布页入口。

## 软件更新（v1.3.0）

安装后点击顶部 **软件更新**。默认启动 15 秒后检查新版本，也可手动检查；只检查，不自动下载或安装。下载后校验文件，由你确认退出并安装。Git 或 AI 任务运行时阻止安装，仓库未提交修改和应用配置保留；安装前请保存尚未保存的编辑内容及提交消息草稿。

旧版本需要先手动安装 v1.3.0，后续更高正式版本才可通过应用内更新获取。便携版、目录版及当前未签名 macOS 版通过发布页手动更新。更新使用公开仓库 `Lord-GEO/HarborGit`，无需在客户端填写 GitHub Token。

发布新版本时必须把 Setup、对应 `.exe.blockmap` 和 **`latest.yml`** 放入同一个 GitHub Release。工作流已补齐这三项；操作、校验命令及验证范围见 [更新与发布指南](docs/UPDATES.md)。

## 源码安装与运行

### 环境要求

- Node.js 22.12+ 和 npm。
- Git 已安装并加入 PATH；Windows 使用 Git for Windows。
- 访问远程仓库需配置 Git 凭据管理器或 SSH 密钥。

获取源码后，在项目根目录执行：

```bash
npm ci
npm start
```

开发和构建命令：

```bash
npm run dev    # 启动开发模式，界面支持热更新
npm run build  # 类型检查并生成生产构建
```

开发模式修改主进程后需要重启。首次运行或打包需要联网下载 Electron 和相关构建工具。

## 打包

### Windows

在 Windows 项目目录执行：

```powershell
npm run dist:setup     # x64 安装版
npm run dist:portable  # x64 便携版
npm run pack           # 未封装的应用目录
```

产物位于 `release/`：

- 安装版：`HarborGit-*-Setup-x64.exe`。
- 便携版：`HarborGit-*-Windows-x64.exe`。
- 目录版：`win-unpacked/`，运行其中的 `HarborGit.exe`。
- 更新附件：`latest.yml`、Setup 对应的 `.exe.blockmap`，与安装包一起上传 Release。

### macOS

在 Mac 上重新执行 `npm ci` 安装依赖，再选择打包命令：

```bash
npm run dist:mac        # Apple Silicon 和 Intel 两种架构
npm run dist:mac:arm64  # 仅 Apple Silicon（M 系列）
npm run dist:mac:x64    # 仅 Intel
```

产物位于 `release/`，文件名为 `HarborGit-版本号-macOS-arm64` 或 `HarborGit-版本号-macOS-x64`，格式为 `.dmg` 和 `.zip`。打开 DMG 后，将应用拖入 Applications。

当前 macOS 配置使用 ad-hoc 签名，未做 Apple 公证；正式分发需要配置 Developer ID 签名与公证。macOS 安装包尚未经过真机验证。

### GitHub Actions

将源码和工作流推送到 GitHub 后，打开 **Actions → Build desktop packages → Run workflow**，即可并行构建 Windows x64、macOS arm64 和 macOS x64，在该次运行的 **Artifacts** 下载产物。

推送与项目版本一致的 `v` 标签（如版本 `1.2.3` 对应标签 `v1.2.3`）会自动构建，全部成功后发布 GitHub Release 并上传安装包。使用此方式无需本地 Mac。

打包后的应用自带 Electron，使用者仍需安装 Git 并配置远程认证。

IDEA 回滚图标使用 JetBrains 的 Apache-2.0 资源；版权与许可见 [JetBrains 图标说明](assets/licenses/JetBrains-NOTICE.txt) 和 [Apache-2.0 许可](assets/licenses/Apache-2.0.txt)。应用自行编写的代码继续使用 MIT 许可。
