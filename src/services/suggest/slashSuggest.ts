import { t } from "i18next";
import {
    Editor,
    EditorPosition,
    EditorSuggest,
    EditorSuggestContext,
    EditorSuggestTriggerInfo,
    FuzzyMatch,
    Notice,
    prepareFuzzySearch,
    TFile,
} from "obsidian";
import { createElement } from "react";

import { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import SlashCommanderPlugin from "@/main";
import { isCommandGroup } from "@/services/command";
import { SlashCommandMatch } from "@/services/search";
import { renderSuggestionItem } from "@/ui/suggest/renderSuggestionItem";
import SuggestedCommand from "@/ui/suggest/SuggestedCommand";
import SuggestedGroup from "@/ui/suggest/SuggestedGroup";

export class SlashSuggester extends EditorSuggest<FuzzyMatch<SlashCommand>> {
    private plugin: SlashCommanderPlugin;
    private containerEl: HTMLElement;
    private currentFilePath: string | null = null;
    private currentRenderedItems: SlashCommand[] = [];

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
        let results: FuzzyMatch<SlashCommand>[];

        const search = prepareFuzzySearch(context.query);
        const onNewLine = context.start.ch == 0;
        const validCommands = useSettingStore.getState().getFlatValidCommands({
            filePath: context.file?.path ?? this.currentFilePath,
            onNewLine,
        });

        if (context.query == "") {
            // Return the full list
            results = validCommands.map((scmd) => {
                return { item: scmd, match: null } as unknown as FuzzyMatch<SlashCommand>;
            });
        } else {
            // Return fuzzy search results without group placeholders
            results = validCommands
                .map((scmd) => {
                    return { item: scmd, match: search(scmd.name) } as FuzzyMatch<SlashCommand>;
                })
                .filter(({ match }) => match)
                .filter(({ item }) => !item.isGroup);
        }

        this.currentRenderedItems = results.slice(0, this.limit).map(({ item }) => item);
        return results;
    }

    public selectSuggestion(result: FuzzyMatch<SlashCommand>): void {
        // Delete the trigger and command query.
        this.context?.editor.replaceRange("", this.context.start, this.context.end);

        // If a group is selected, do nothing. Otherwise, execute the command.
        if (!isCommandGroup(result.item)) {
            if (result.item.action) {
                this.plugin.app.commands.executeCommandById(result.item.action);
            } else {
                new Notice(t("suggest.invalid_command"));
            }
        }

        this.close();
    }

    public renderSuggestion(result: FuzzyMatch<SlashCommand>, el: HTMLElement): void {
        this.containerEl = el;
        renderSuggestionItem(
            el,
            createElement(isCommandGroup(result.item) ? SuggestedGroup : SuggestedCommand, {
                plugin: this.plugin,
                result: result,
                renderedItems: this.currentRenderedItems,
            })
        );
    }

    public unload(): void {
        // Clean up resources if needed
    }
}
