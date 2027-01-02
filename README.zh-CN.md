# Slash Commander

[![Obsidian 下载量][plugin-downloads-badge]][plugin-downloads-link] [![GitHub 下载量][github-releases-badge]][github-releases-link] ![GitHub 星标数][github-stars-badge]<br>
[![测试][github-test-badge]][github-test-link] ![行覆盖率][coverage-lines-badge] ![总覆盖率][coverage-total-badge]

[在 Obsidian 中安装][plugin-downloads-link] · [English](README.md)

在 [Obsidian](https://obsidian.md) 里自定义斜杠命令菜单。写笔记时输入 `/` 调出常用命令，选中文字后也能用快捷键打开同一份菜单。

![在周报中输入 / 打开自定义菜单，当前选中 Format 命令组。](docs/images/slash-menu.png) ![选中“Release notes”后，在文字旁打开 Format 组，当前选中 Bold。](docs/images/selection-menu.png)

## 功能一览

- **自定义菜单** — 挑选 Obsidian 和社区插件提供的命令，给它们改名、换图标。
- **多级分组** — 拖动命令调整顺序和层级，用鼠标或方向键浏览分组。
- **跨组搜索** — 支持模糊匹配，也可以输入多个单词的开头查找命令。
- **多个触发符** — 可以替换 `/`，也可以用多种触发符打开同一份菜单。
- **保留选文** — 选中文字后，用命令面板或快捷键打开菜单，直接对选文执行命令。
- **显示条件** — 根据笔记路径、设备和光标位置决定显示哪些命令。

## 快速上手

1. 打开**设置 → 社区插件**，按提示启用社区插件。点击**浏览**，搜索 **Slash Commander**，安装并启用。
2. 在笔记的空行输入 `/table`，按 **Enter** 插入表格。默认菜单里就有 **Table**。

如果内置的「斜杠命令」也占用了 `/`，可以关闭它，或在 Slash Commander 里更换**命令触发符**。

使用 [BRAT](https://github.com/TfTHacker/obsidian42-brat) 的用户可以添加 `alephpiece/obsidian-slash-commander`，再启用插件。

## 建一个「格式」命令组

打开**设置 → Slash Commander → 绑定**。图中是 **Format → Bold**，这里用「格式 → 加粗」。

![绑定标题右侧有一个圆圈加号。Format 行中高亮的是添加子命令按钮，下方缩进显示 Bold。](docs/images/format-group.png)

1. 点击「绑定」右侧的圆圈加号（**添加命令**），打开「是否为命令组？」开关。取名「格式」，选好图标后保存。
2. 在「格式」这一行点击带加号的列表图标（**添加子命令**）。这次让「是否为命令组？」保持关闭。
3. 在**名称**栏输入「加粗」，以后就用这个名字搜索。**ID** 留空即可，灰色文字是自动生成的值。
4. 在**命令**栏搜索「加粗」，从结果中选择「加粗/取消加粗」。这一栏会变成 `editor:toggle-bold`。确认图标后保存。

![添加加粗命令时，命令组开关关闭，名称为 Bold，ID 自动生成，命令为 editor:toggle-bold，图标为粗体字母 B。](docs/images/add-command.png)

## 对选中的文字执行命令

选中文字后，直接输入 `/` 会替换选文。要给这段文字加粗，从命令面板运行 **Slash Commander: 打开命令菜单**，再选择**格式 → 加粗**。

在桌面端，空间足够时菜单会在选文或光标旁打开。移动端使用 Obsidian 的原生搜索面板。

在**设置 → 快捷键**里为「打开命令菜单」分配快捷键。即使关掉所有触发符，快捷键也能打开菜单。

## 浏览和搜索

- 输入 `/` 后可以点击命令组，也可以用 **↑** 和 **↓** 选中一组，按 **→** 进入，按 **←** 返回。
- 输入 `/加粗` 就能找到刚才添加的命令，无需先进入「格式」组。按 **Enter** 执行，按 **Esc** 结束搜索并保留输入的文字。
- 像第一张图那样，把「在笔记中查找并替换」命名为 **Search and replace**，输入 `/sea re` 就能找到它。输入空格后菜单会暂时收起，匹配到下一个单词时再出现。

手动打开菜单时，插件会根据 Obsidian 的判断隐藏光标处不可用的命令。用 `/` 搜索时，插件会在选定命令后先移除搜索文字，再检查命令能否执行。若无法执行，会显示提示。

## 菜单设置

默认情况下，在行首、空白字符（含全角空格）或 `，。！？：；` 中任一标点后输入 `/` 都能打开菜单。

- 开启**更多触发符**，在**额外触发符**旁点击**添加**，填入 `、`。这样写中文时，在行首输入顿号就能打开菜单，无需切换输入法。
- 把 **Table** 的**触发模式**设为**仅限新行**，让表格命令只在行首显示。其他命令不受影响，在空格后输入 `/加粗` 仍能找到「加粗」。
- 开启**仅在新行触发**后，所有触发符都只在行首生效。在句中仍可用快捷键打开菜单。
- 在**路径可见性 → 包含路径**里填入 `Meetings/**`，让命令只在 Meetings 文件夹及其子文件夹里显示。用**设备模式**可以限定命令只在桌面端或移动端显示。
- 开启**显示命令描述**，可以在自定义名称下方看到原命令名。

## 开发与致谢

[开发环境与构建](README.md#development) · [发布流程](README.md#release) · [致谢](README.md#credits)

<!-- badges and links -->
[github-test-badge]: https://github.com/alephpiece/obsidian-slash-commander/actions/workflows/test.yml/badge.svg
[github-test-link]: https://github.com/alephpiece/obsidian-slash-commander/actions
[github-stars-badge]: https://custom-icon-badges.demolab.com/github/stars/alephpiece/obsidian-slash-commander?logo=star
[github-releases-badge]: https://img.shields.io/github/downloads/alephpiece/obsidian-slash-commander/total?logo=GitHub
[github-releases-link]: https://github.com/alephpiece/obsidian-slash-commander/releases
[plugin-downloads-badge]: https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fobsidianmd%2Fobsidian-releases%2Fmaster%2Fcommunity-plugin-stats.json&query=%24%5B%22slash-commander%22%5D.downloads&logo=obsidian&label=downloads
[plugin-downloads-link]: https://obsidian.md/plugins?id=slash-commander
[coverage-lines-badge]: ./badges/coverage-lines.svg
[coverage-total-badge]: ./badges/coverage-total.svg
