# Slash Commander

[![Obsidian downloads][plugin-downloads-badge]][plugin-downloads-link] [![GitHub downloads][github-releases-badge]][github-releases-link] ![GitHub stars][github-stars-badge]<br>
[![Tests][github-test-badge]][github-test-link] ![Line coverage][coverage-lines-badge] ![Total coverage][coverage-total-badge]

[Install in Obsidian][plugin-downloads-link] · [简体中文](README.zh-CN.md)

Build your own slash command menu for [Obsidian](https://obsidian.md). Type `/` as you
write, or open the same menu with a hotkey to work on selected text.

![Typing / opens a custom menu with Format selected.](docs/images/slash-menu.png) ![With “Release notes” selected, the Format group opens beside the text and highlights Bold.](docs/images/selection-menu.png)

## Features

- **Custom menu** — Choose commands from Obsidian and community plugins, rename them, and pick icons.
- **Nested groups** — Drag to reorder commands. Browse groups with the mouse or arrow keys.
- **Cross-group search** — Find commands with fuzzy matching or multi-word search.
- **Multiple triggers** — Replace `/` or add other triggers that open the same menu.
- **Selected text** — Open the menu with a hotkey to run a command on your selection.
- **Visibility rules** — Show commands by file path, device, or position in a line.

## Quick start

1. Open **Settings → Community plugins** and enable community plugins if prompted.
   Click **Browse** and search for **Slash Commander**.
2. Install and enable the plugin. On a blank line in a note, type `/table` and press
   **Enter** to insert a table from the default menu.

If the built-in **Slash commands** plugin also uses `/`, turn it off or choose another
**Command trigger** in Slash Commander.

Using [BRAT](https://github.com/TfTHacker/obsidian42-brat)? Add
`alephpiece/obsidian-slash-commander` and enable the plugin.

## Create the Format group

Open **Settings → Slash Commander → Bindings**.

![Bindings with a circled plus in the header, the Add child command button highlighted on the Format row, and Bold nested underneath.](docs/images/format-group.png)

1. Click the circled plus next to **Bindings** (**Add command**). Enable the **Is group?**
   toggle, name the group `Format`, choose an icon, and save.
2. On the **Format** row, click the list icon with a plus (**Add child command**).
   Leave **Is group?** off.
3. Set **Name** to `Bold`. Leave **ID** blank to use the generated value shown in gray.
4. In **Command**, search for **Toggle bold** and select it from the results.
   The field now shows `editor:toggle-bold`. Choose an icon if needed, then save.

![The Bold command with Is group off, an automatically generated ID, editor:toggle-bold as the command, and the bold icon.](docs/images/add-command.png)

## Run a command on selected text

Typing `/` replaces selected text. To make a selection bold, open the command palette,
run **Slash Commander: Open command menu**, and choose **Format → Bold**.

On desktop, the menu opens beside the selection or cursor when space allows.
On mobile, it uses Obsidian’s standard prompt.

Assign **Open command menu** a hotkey in **Settings → Hotkeys**.
The hotkey works even with all typed triggers turned off.

## Browse or search

- Type `/` and click a group, or use **↑** and **↓** to highlight it.
  Press **→** to enter and **←** to go back.
- Type `/bo` to find **Bold** without opening **Format**. Press **Enter** to run the
  highlighted command or **Esc** to keep what you typed.
- In the first screenshot, **Find and replace in note** appears as **Search and replace**.
  With that name, `/sea re` matches the first and last words. The menu hides after the
  space and returns when the next word matches.

Opening the menu manually hides commands Obsidian marks as unavailable at the cursor.
With `/`, the plugin removes your query before checking the command and tells you if it can’t run.

## Menu settings

By default, `/` works at the start of a line, after whitespace, or after Chinese
punctuation such as `，` or `：`.

- Turn on **More triggers**. Under **Additional triggers**, click **Add** and enter
  `::` to use it alongside `/`.
- To show **Table** only at the start of a line, edit it and set **Trigger mode** to
  **Newline only**. You can still type `/bo` after a space to find **Bold**.
- Turn on **Only on new line** to limit all typed triggers to the start of a line.
  The hotkey still works mid-sentence.
- Enter `Meetings/**` under **Path visibility → Include paths** to show a command only
  in that folder and its subfolders. Use **Device mode** to limit it to desktop or mobile.
- Turn on **Show command descriptions** to see original command names below your own.

## Development

Use Node.js 22.13 or newer. Corepack uses the pnpm version pinned in `package.json`.

```shell
corepack enable
pnpm install
pnpm dev          # Rebuild on changes
pnpm lint:check   # Check source, dependencies, manifest, and license
pnpm build:check  # Run lint, type checking, and tests
pnpm build        # Production build
```

### Release

The version scripts and the release workflow run `pnpm build:check`. To preview Obsidian's
automated review before tagging, use **Review branch** in the
[developer dashboard](https://docs.obsidian.md/community-directory/manage-entry).

Run one of the following commands to bump the version in `package.json`, sync
`manifest.json`, and create a local commit and tag. The script updates `versions.json`
only when the minimum supported Obsidian version changes.

```shell
pnpm version:patch
pnpm version:minor
pnpm version:major
```

Review the commit and tag before pushing them.

```shell
git push
git push --tags
```

## Credits

- [Better Slash Commands](https://github.com/SPiCaRiA/obsidian-better-slash-commands)
  inspired the original idea and logic.
- [Commander](https://github.com/phibr0/obsidian-commander) informed the UI design
  and data structures.
- [FelipeRearden](https://github.com/FelipeRearden) suggested the original command menu.
  Its suggestions drew on [Periodic Notes](https://github.com/liamcain/obsidian-periodic-notes)
  and [Admonitions](https://github.com/javalent/admonitions), and its positioning drew on
  [Highlightr](https://github.com/chetachiezikeuzor/Highlightr-Plugin) and
  [Typing Assistant](https://github.com/Jambo2018/notion-assistant-plugin).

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
