import {
    Editor,
    EditorPosition,
    EditorSuggest,
    EditorSuggestContext,
    EditorSuggestTriggerInfo,
    FuzzyMatch,
    TFile,
} from "obsidian";

import { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import SlashCommanderPlugin from "@/main";
import type { SlashCommandMatch } from "@/services/search";
import { renderSuggestionItem } from "@/ui/suggest/renderSuggestionItem";

import { CommandMenu, runMenuCommand } from "./commandMenu";

export class SlashSuggester extends EditorSuggest<FuzzyMatch<SlashCommand>> {
    private plugin: SlashCommanderPlugin;
    private currentFilePath: string | null = null;

    // These EditorSuggest controls are undocumented. Reading the selection
    // is only needed for ArrowRight. Enter and clicks work without it.
    declare private showSuggestions: (results: FuzzyMatch<SlashCommand>[]) => void;
    declare private suggestions: {
        getSelectedValue?(): FuzzyMatch<SlashCommand> | null;
        setSelectedItem(index: number, event: KeyboardEvent | MouseEvent | null): void;
    };

    private readonly menu = new CommandMenu(
        this,
        () => this.suggestions?.getSelectedValue?.()?.item,
        (results, index) => {
            this.showSuggestions(results);
            this.suggestions.setSelectedItem(index, null);
        }
    );

    public constructor(plugin: SlashCommanderPlugin) {
        super(plugin.app);
        this.plugin = plugin;
    }

    public onTrigger(
        cursor: EditorPosition,
        editor: Editor,
        file: TFile | null
    ): EditorSuggestTriggerInfo | null {
        const settings = useSettingStore.getState().settings;
        const queryPattern = settings.queryPattern;
        const currentLine = editor.getLine(cursor.line).slice(0, cursor.ch);
        let lastWordIndex = 0;
        let lastWord = currentLine;

        if (!settings.triggerOnlyOnNewLine) {
            // Only the last word of the line will trigger slash commands.
            lastWordIndex = currentLine.lastIndexOf(" ") + 1;
            lastWord = currentLine.slice(lastWordIndex, cursor.ch);
        }

        const matchRes = lastWord.match(queryPattern) as SlashCommandMatch | null;

        if (matchRes === null) {
            this.currentFilePath = null;
            return null;
        }

        this.currentFilePath = file?.path ?? null;

        return {
            start: {
                ...cursor,
                // Starting ch of the prompt + command group
                ch: lastWordIndex + matchRes.indices.groups.fullQuery[0],
            },
            end: cursor,
            query: matchRes.groups.commandQuery,
        };
    }

    public getSuggestions(context: EditorSuggestContext): FuzzyMatch<SlashCommand>[] {
        const commands = useSettingStore.getState().getVisibleCommands({
            filePath: context.file?.path ?? this.currentFilePath,
            onNewLine: context.start.ch === 0,
        });
        const canNavigate =
            typeof this.showSuggestions === "function" &&
            typeof this.suggestions?.setSelectedItem === "function";
        return this.menu.getSuggestions(commands, context.query, canNavigate);
    }

    public selectSuggestion(
        result: FuzzyMatch<SlashCommand>,
        event?: KeyboardEvent | MouseEvent
    ): void {
        const item = this.menu.select(result, event);
        if (!item) return;

        const context = this.context;
        this.close();
        const active = this.plugin.app.workspace.activeEditor;
        if (!context || active?.editor !== context.editor) return;
        if (context.file && context.file !== active.file) return;
        runMenuCommand(this.plugin, item, context);
    }

    public close(): void {
        this.menu.reset();
        super.close();
    }

    public renderSuggestion(result: FuzzyMatch<SlashCommand>, el: HTMLElement): void {
        renderSuggestionItem(el, this.plugin, result, this.menu);
    }
}
