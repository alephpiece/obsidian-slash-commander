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
import { findInlineTrigger, matchWordPrefixes } from "@/services/search";
import { renderSuggestionItem } from "@/ui/suggest/renderSuggestionItem";

import { CommandMenu, runMenuCommand } from "./commandMenu";

interface InlineQuery {
    editor: Editor;
    line: number;
    start: number;
    before: string;
    after: string;
}

export class SlashSuggester extends EditorSuggest<FuzzyMatch<SlashCommand>> {
    private plugin: SlashCommanderPlugin;
    private currentFilePath: string | null = null;
    private inline?: InlineQuery;
    private pending?: AbortController;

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
        plugin.register(this.clearQuery);
    }

    private readonly clearQuery = (): void => {
        this.pending?.abort();
        this.pending = undefined;
        this.inline = undefined;
    };

    // While the popover is closed Obsidian no longer routes Escape to its
    // scope. Observe cancellation only until the next edit or loss of focus.
    private pauseQuery(): void {
        if (this.pending) return;
        this.pending = new AbortController();
        const options = { capture: true, signal: this.pending.signal };
        activeDocument.addEventListener(
            "keydown",
            (event) => {
                if (event.isComposing) return;
                if (event.key === "Escape" || event.key.startsWith("Arrow")) this.clearQuery();
            },
            options
        );
        activeDocument.addEventListener("pointerdown", this.clearQuery, options);
        activeDocument.activeElement?.addEventListener("blur", this.clearQuery, options);
    }

    public onTrigger(
        cursor: EditorPosition,
        editor: Editor,
        file: TFile | null
    ): EditorSuggestTriggerInfo | null {
        const { queryPattern, triggerOnlyOnNewLine } = useSettingStore.getState().settings;
        const line = editor.getLine(cursor.line);
        const before = line.slice(0, cursor.ch);
        const after = line.slice(cursor.ch);
        const path = file?.path ?? null;
        const previous = this.inline;
        const paused = !!this.pending;
        const sameFile = this.currentFilePath === path;
        this.clearQuery();
        this.currentFilePath = null;

        let start = triggerOnlyOnNewLine ? 0 : findInlineTrigger(before, queryPattern);
        if (start === null) {
            // Do not search backwards through prose or extend a query just by
            // moving the caret over existing words.
            if (
                !previous ||
                previous.editor !== editor ||
                !sameFile ||
                previous.line !== cursor.line ||
                previous.after !== after
            )
                return null;
            if (!paused && !this.context?.query) return null;
            // A space can be extended or erased. After a miss, the only safe
            // continuation is an immediate deletion from the end of the query.
            const missed = paused && !previous.before.endsWith(" ");
            const adding = !missed && before.startsWith(previous.before);
            const erasing = previous.before.startsWith(before);
            if (!adding && !erasing) return null;
            start = previous.start;
        }

        const query = queryPattern.exec(before.slice(start))?.groups?.commandQuery;
        if (query === undefined) return null;
        this.currentFilePath = path;
        if (!triggerOnlyOnNewLine) {
            if (query.startsWith(" ") || query.includes("  ") || /[^\S ]/.test(query)) return null;
            this.inline = { editor, line: cursor.line, start, before, after };
            if (query.endsWith(" ")) {
                this.pauseQuery();
                return null;
            }
        }
        return { start: { ...cursor, ch: start }, end: cursor, query };
    }

    public getSuggestions(context: EditorSuggestContext): FuzzyMatch<SlashCommand>[] {
        const store = useSettingStore.getState();
        const commands = store.getVisibleCommands({
            filePath: context.file?.path ?? this.currentFilePath,
            onNewLine: context.start.ch === 0,
        });
        const canNavigate =
            typeof this.showSuggestions === "function" &&
            typeof this.suggestions?.setSelectedItem === "function";
        const wordFilter =
            !store.settings.triggerOnlyOnNewLine && context.query.includes(" ")
                ? matchWordPrefixes(context.query)
                : undefined;
        const results = this.menu.getSuggestions(commands, context.query, canNavigate, wordFilter);
        if (wordFilter && !results.length && this.inline) this.pauseQuery();
        return results;
    }

    public selectSuggestion(
        result: FuzzyMatch<SlashCommand>,
        event?: KeyboardEvent | MouseEvent
    ): void {
        const item = this.menu.select(result, event);
        if (!item) return;

        const context = this.context;
        const inline = this.inline;
        this.close();
        const active = this.plugin.app.workspace.activeEditor;
        if (!context || active?.editor !== context.editor) return;
        if (context.file && context.file !== active.file) return;
        if (inline && context.editor.getLine(inline.line) !== inline.before + inline.after) return;
        runMenuCommand(this.plugin, item, context);
    }

    public close(): void {
        if (!this.pending) this.inline = undefined;
        this.menu.reset();
        super.close();
    }

    public renderSuggestion(result: FuzzyMatch<SlashCommand>, el: HTMLElement): void {
        renderSuggestionItem(el, this.plugin, result, this.menu);
    }
}
