import { t } from "i18next";
import { type Editor, Notice, type TFile } from "obsidian";

import { useSettingStore } from "@/data/stores/useSettingStore";
import type SlashCommanderPlugin from "@/main";

import { markSelection, type MenuLayout, positionMenu } from "./standaloneLayout";
import { StandalonePalette } from "./standalonePalette";

/** One editor session owns the menu, even when a command opens another modal. */
export class MenuSuggest {
    private current?: StandalonePalette;

    public constructor(private readonly plugin: SlashCommanderPlugin) {}

    public open(editor: Editor, file: TFile | null, layout: MenuLayout): void {
        this.close();
        const { app } = this.plugin;
        const items = useSettingStore.getState().getVisibleCommands({
            filePath: file?.path ?? null,
            onNewLine: editor.getCursor("from").ch === 0,
        });
        const selection = markSelection(editor);
        const palette = new StandalonePalette(this.plugin, items, (item) => {
            selection?.clear();
            if (this.current !== palette) return;
            this.current = undefined;
            const active = app.workspace.activeEditor;
            if (active?.editor !== editor || active.file !== file) return;

            // The editor owns the selection. Re-focus it before dispatch, never
            // after a command that might have opened a dialog or changed files.
            editor.focus();
            if (!item) return;
            if (item.action) app.commands.executeCommandById(item.action);
            else new Notice(t("suggest.invalid_command"));
        });
        this.current = palette;
        positionMenu(palette, editor, layout, selection?.range);
        palette.open();
    }

    public close(): void {
        const previous = this.current;
        this.current = undefined;
        previous?.close();
    }
}
