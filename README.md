# Slash Commander

[![][plugin-downloads-badge]][plugin-downloads-link]
[![][github-releases-badge]][github-releases-link]
[![][github-test-badge]][github-test-link]
![][coverage-lines-badge]
![][coverage-total-badge]
![][github-stars-badge]

Customizable slash command list for [Obsidian](https://obsidian.md).

## Features

- **Customizable slash menu**
  - Choose which commands appear and customize their names and icons.
  - Drag and drop to reorder commands.
- **Command groups and search**
  - Browse groups with the mouse or arrow keys.
  - Type to search across groups with fuzzy matching.
- **Flexible triggers**
  - Change the default `/` trigger or add more triggers.
  - Limit the menu to the start of a line, or set a trigger mode for each command.
  - Open the same menu with a hotkey while keeping your text selected.

## How to install

### Community plugins

1. Open Obsidian settings and scroll to "Community plugins".
2. Turn off the restricted mode.
3. Browse community plugins, search `Slash Commander` and install it.
4. Enable this plugin.

### Using BRAT

1. Install this plugin using BRAT.
   - Go to "Community plugins" and install "Obsidian42 - BRAT". 
   - Add https://github.com/alephpiece/obsidian-slash-commander to BRAT.
2. Enable this plugin.

## How to use

### Simple usage

Type `/` in a note to browse your commands. By default, you can start at the
beginning of a line, after whitespace, or after Chinese punctuation such as
`，` or `：`. Start typing a name to search across groups.

For multi-word names, type the start of each word in order. For example,
`/ins ta` finds **Insert table**. You can skip words, so `/sea re` finds
**Search and replace**.

A space closes the menu until the next word matches. Press Esc to end the
search and keep what you typed.

![slash-commander-usage](https://github.com/alephpiece/obsidian-slash-commander/assets/22237751/bf30296d-0588-48f0-852f-ef1deaf46e27)

### Run a command on selected text

Select text in a note and choose **Slash Commander: Open command menu** in
Obsidian's command palette. Browse or search your list without replacing the
selection. For example, if you've added **Toggle bold**, select it and press
Enter to format the selected text.

You can assign this command a hotkey in **Settings → Hotkeys**. It also works
at the cursor, even if you've disabled all typed triggers.

When you open the menu manually, it hides commands Obsidian reports as
unavailable at the cursor. For example, if you add a command to rename
headings, you'll see it when the cursor is in a heading.

Typing `/` can temporarily change the line, so Slash Commander checks your
choice after removing the query. If the command is unavailable, a notice
tells you which command couldn't run.

### Add a new slash command

![slash-commander-add](https://github.com/alephpiece/obsidian-slash-commander/assets/22237751/95750d82-1846-4a29-af13-9e450cca4a65)

### Define your own trigger(s)

![slash-commander-triggers](https://github.com/alephpiece/obsidian-slash-commander/assets/22237751/94f63b78-bf79-45f2-b84b-9bcdb5fe393e)

### Triggering on new line

![slash-commander-newline](https://github.com/alephpiece/obsidian-slash-commander/assets/22237751/1343483e-d889-496d-a05f-dd80bcad1797)

### Show descriptions

![slash-commander-description](https://github.com/alephpiece/obsidian-slash-commander/assets/22237751/9b1f3cf9-f04b-4d0b-96ac-b8520edb09e4)

## Development

Requires Node.js 22.13 or newer. Corepack is recommended so the pinned pnpm
version in `package.json` is used.

```shell
# enable package manager
corepack enable

# install deps
pnpm install

# dev
pnpm dev

# build
pnpm build
```

## Release

Version bumps use the package manager's version lifecycle. The command updates
`package.json`, syncs `manifest.json`, updates `versions.json` only when the
minimum Obsidian app version changes, then creates a local commit and tag.

```shell
pnpm version:patch
pnpm version:minor
pnpm version:major
```

Review the generated commit and tag, then push them manually when ready:

```shell
git push
git push --tags
```

## Credits

- Idea & logic: [Better Slash Commands](https://github.com/SPiCaRiA/obsidian-better-slash-commands)
- UI design & data structures: based on [Commander](https://github.com/phibr0/obsidian-commander)
- Original command menu:
  - idea: [FelipeRearden](https://github.com/FelipeRearden)
  - suggester: [Periodic Notes](https://github.com/liamcain/obsidian-periodic-notes) and [Admonitions](https://github.com/javalent/admonitions)
  - positioning: [Highlightr](https://github.com/chetachiezikeuzor/Highlightr-Plugin) and [Typing Assistant](https://github.com/Jambo2018/notion-assistant-plugin)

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
