import { t } from "i18next";
import { type FuzzyMatch, Scope, SuggestModal } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";
import type SlashCommanderPlugin from "@/main";
import { getFlattenedCommands, isCommandGroup } from "@/services/command";
import { renderSuggestionItem } from "@/ui/suggest/renderSuggestionItem";

import { CommandMenu } from "./commandMenu";

type Suggestion = FuzzyMatch<SlashCommand>;

function isCompositionKey(event: KeyboardEvent | MouseEvent): boolean {
    return (
        "key" in event && (event.isComposing || event.key === "Process" || event.keyCode === 229)
    );
}

export class StandalonePalette extends SuggestModal<Suggestion> {
    // SuggestModal exposes confirmation, but refreshing a group in place and
    // restoring the highlighted row require its undocumented chooser.
    declare private chooser?: {
        getSelectedValue?(): Suggestion | null;
        setSuggestions(results: Suggestion[]): void;
        setSelectedItem(index: number, event: KeyboardEvent | MouseEvent | null): void;
    };

    private readonly menu = new CommandMenu(
        this,
        () => this.chooser?.getSelectedValue?.()?.item,
        (results, index) => {
            this.chooser?.setSuggestions(results);
            this.chooser?.setSelectedItem(index, null);
        }
    );
    private compositionScope?: Scope;
    private choice?: SlashCommand;
    private finished = false;

    public constructor(
        private readonly plugin: SlashCommanderPlugin,
        private readonly commands: SlashCommand[],
        private readonly finish: (item?: SlashCommand) => void
    ) {
        super(plugin.app);
        this.shouldRestoreSelection = false;
        this.modalEl.addClass("cmdr-standalone-palette");
        this.setPlaceholder(t("standalone.placeholder"));
        this.inputEl.setAttribute("aria-label", t("standalone.placeholder"));
        this.emptyStateText = t("suggest.no_matches");
        this.scope.register([], "Tab", (event) => {
            if (this.compositionScope || isCompositionKey(event)) return;
            this.selectActiveSuggestion(event);
            return false;
        });

        // Give the IME the arrow keys, Enter and Escape before the modal or group
        // keymap can handle them. Search still receives the input events.
        this.inputEl.addEventListener("compositionstart", () => {
            if (this.finished || this.compositionScope) return;
            this.compositionScope = new Scope();
            this.modalEl.addClass("cmdr-composing");
            this.app.keymap.pushScope(this.compositionScope);
        });
        this.inputEl.addEventListener("compositionend", () => this.endComposition());
    }

    private endComposition(): void {
        if (!this.compositionScope) return;
        this.modalEl.removeClass("cmdr-composing");
        this.app.keymap.popScope(this.compositionScope);
        this.compositionScope = undefined;
    }

    public getSuggestions(query: string): Suggestion[] {
        const canNavigate =
            typeof this.chooser?.setSuggestions === "function" &&
            typeof this.chooser?.setSelectedItem === "function";
        const commands =
            query || canNavigate
                ? this.commands
                : getFlattenedCommands(this.commands).filter((item) => !isCommandGroup(item));
        return this.menu.getSuggestions(commands, query);
    }

    public renderSuggestion(result: Suggestion, el: HTMLElement): void {
        renderSuggestionItem(el, this.plugin, result, this.menu);
    }

    // Bypass the native auto-close so groups can open in place.
    public selectSuggestion(result: Suggestion, event: KeyboardEvent | MouseEvent): void {
        this.onChooseSuggestion(result, event);
    }

    public onChooseSuggestion(result: Suggestion, event: KeyboardEvent | MouseEvent): void {
        if (this.finished || this.compositionScope || isCompositionKey(event)) return;
        event.preventDefault();
        event.stopPropagation();
        if (!this.menu.renderedItems.includes(result.item)) return;
        const item = this.menu.select(result, event);
        if (!item) return;
        this.choice = item;
        this.close();
    }

    public close(): void {
        if (this.finished) return;
        this.finished = true;
        this.endComposition();
        this.menu.reset();
        super.close();
        this.finish(this.choice);
    }
}
