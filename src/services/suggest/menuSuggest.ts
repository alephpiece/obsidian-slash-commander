import type { Editor, TFile } from "obsidian";

import { useSettingStore } from "@/data/stores/useSettingStore";
import type SlashCommanderPlugin from "@/main";

import { runMenuCommand } from "./commandMenu";
import { CommandMenuModal } from "./commandMenuModal";
import { positionMenu } from "./menuPlacement";

/** One editor session owns the menu, even when a command opens another modal. */
export class MenuSuggest {
    private current?: CommandMenuModal;

    public constructor(private readonly plugin: SlashCommanderPlugin) {}

    public open(editor: Editor, file: TFile | null): void {
        this.close();
        const { app } = this.plugin;
        const items = useSettingStore.getState().getVisibleCommands({
            filePath: file?.path ?? null,
            onNewLine: editor.getCursor("from").ch === 0,
            checkAvailability: true,
        });
        const modal = new CommandMenuModal(this.plugin, items, (item) => {
            clearHighlight?.();
            if (this.current !== modal) return;
            this.current = undefined;
            const active = app.workspace.activeEditor;
            if (active?.editor !== editor || active.file !== file) return;

            // The editor owns the selection. Re-focus it before dispatch, never
            // after a command that might have opened a dialog or changed files.
            editor.focus();
            if (item) runMenuCommand(this.plugin, item);
        });
        const clearHighlight = positionMenu(modal, editor);
        this.current = modal;
        modal.open();
    }

    public close(): void {
        const previous = this.current;
        this.current = undefined;
        previous?.close();
    }
}
