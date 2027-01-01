import { t } from "i18next";
import {
    Editor,
    EditorPosition,
    EditorSuggest,
    EditorSuggestContext,
    EditorSuggestTriggerInfo,
    FuzzyMatch,
    Notice,
    TFile,
} from "obsidian";

import { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import SlashCommanderPlugin from "@/main";
import { getFlattenedCommands, isCommandGroup } from "@/services/command";
import type { SlashCommandMatch } from "@/services/search";
import { renderSuggestionItem } from "@/ui/suggest/renderSuggestionItem";

import { CommandMenu } from "./commandMenu";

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
        let commands = useSettingStore.getState().getVisibleCommands({
            filePath: context.file?.path ?? this.currentFilePath,
            onNewLine: context.start.ch === 0,
        });
        const canNavigate =
            typeof this.showSuggestions === "function" &&
            typeof this.suggestions?.setSelectedItem === "function";
        if (!context.query && !canNavigate) {
            commands = getFlattenedCommands(commands).filter((item) => !isCommandGroup(item));
        }
        return this.menu.getSuggestions(commands, context.query);
    }

    public selectSuggestion(result: FuzzyMatch<SlashCommand>): void {
        const { item } = result;
        if (isCommandGroup(item)) {
            this.menu.navigate(item);
            return;
        }

        this.context?.editor.replaceRange("", this.context.start, this.context.end);
        if (item.action) {
            this.plugin.app.commands.executeCommandById(item.action);
        } else {
            new Notice(t("suggest.invalid_command"));
        }
        this.close();
    }

    public close(): void {
        this.menu.reset();
        super.close();
    }

    public renderSuggestion(result: FuzzyMatch<SlashCommand>, el: HTMLElement): void {
        renderSuggestionItem(el, this.plugin, result, this.menu.renderedItems, this.menu.group);
    }
}
