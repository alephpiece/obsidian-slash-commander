import { t } from "i18next";
import { type App, type EditorSuggestContext, type FuzzyMatch, Notice, Scope } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";
import type SlashCommanderPlugin from "@/main";
import {
    canExecuteCommand,
    getFlattenedCommands,
    getObsidianCommand,
    isCommandGroup,
} from "@/services/command";
import { matchCommands } from "@/services/search";

type Suggestion = FuzzyMatch<SlashCommand>;

/** Confirm against the text the command will actually see. */
export function runMenuCommand(
    plugin: SlashCommanderPlugin,
    item: SlashCommand,
    trigger?: EditorSuggestContext
): void {
    const command = getObsidianCommand(plugin, item);
    // Leave the query alone if the action disappeared. Otherwise consume it
    // before checking, since a prefix like /rename can turn a heading into text.
    if (command && trigger) trigger.editor.replaceRange("", trigger.start, trigger.end);
    if (!command || !canExecuteCommand(plugin, command)) {
        new Notice(t("suggest.unavailable", { name: item.name }));
        return;
    }
    plugin.app.commands.executeCommandById(command.id);
}

/** A group is a browsing choice. Typing always starts a search across the visible tree. */
export class CommandMenu {
    public renderedItems: SlashCommand[] = [];
    public searchGroups: SlashCommand[] = [];
    private readonly parents: { group: SlashCommand; items: SlashCommand[] }[] = [];
    private readonly groupScope: Scope;

    public constructor(
        private readonly owner: { app: App; scope: Scope; limit: number },
        getSelectedItem: () => SlashCommand | undefined,
        private readonly refresh: (suggestions: Suggestion[], index: number) => void
    ) {
        // Leave cursor movement alone unless the selected row opens a group.
        owner.scope.register([], "ArrowRight", (event) => {
            const item = getSelectedItem();
            if (event.isComposing || !item || item === this.group || !isCommandGroup(item)) return;
            this.navigate(item);
            return false;
        });

        this.groupScope = new Scope(owner.scope);
        for (const key of ["ArrowLeft", "Escape"]) {
            this.groupScope.register([], key, (event) => {
                if (event.isComposing || !this.group) return;
                this.navigate(this.group);
                return false;
            });
        }
    }

    public get group(): SlashCommand | undefined {
        return this.parents[this.parents.length - 1]?.group;
    }

    public getSuggestions(
        commands: SlashCommand[],
        query: string,
        canNavigate: boolean,
        acceptsName?: (name: string) => boolean
    ): Suggestion[] {
        this.reset();
        let candidates = commands;
        if (query || !canNavigate) {
            // Both flat views need the parent groups to distinguish same-name actions.
            candidates = getFlattenedCommands(commands);
            this.searchGroups = candidates.filter(isCommandGroup);
            if (!query) candidates = candidates.filter((item) => !isCommandGroup(item));
        }
        if (acceptsName) candidates = candidates.filter((item) => acceptsName(item.name));
        const results = matchCommands(candidates, query);
        this.renderedItems = results.slice(0, this.owner.limit).map(({ item }) => item);
        return results;
    }

    /** Navigate in place or return the command the caller should execute. */
    public select(
        { item }: Suggestion,
        event?: KeyboardEvent | MouseEvent
    ): SlashCommand | undefined {
        if (!this.renderedItems.includes(item)) return;
        // Holding the key that opened a group must not confirm its first child.
        if (event && "repeat" in event && event.repeat) return;
        if (!isCommandGroup(item)) return item;
        this.navigate(item);
    }

    private navigate(group: SlashCommand): void {
        const parent = this.parents[this.parents.length - 1];
        let index: number;
        if (parent?.group === group) {
            this.parents.pop();
            if (!this.group) this.owner.app.keymap.popScope(this.groupScope);
            this.renderedItems = parent.items;
            index = parent.items.indexOf(group);
        } else {
            if (!this.group) this.owner.app.keymap.pushScope(this.groupScope);
            this.parents.push({ group, items: this.renderedItems });
            // The current group doubles as the back row. Start on its first child.
            this.renderedItems = [group, ...(group.children ?? [])].slice(0, this.owner.limit);
            index = 1;
        }
        this.refresh(matchCommands(this.renderedItems, ""), index);
    }

    public reset(): void {
        if (this.group) this.owner.app.keymap.popScope(this.groupScope);
        this.parents.length = 0;
        this.renderedItems = [];
        this.searchGroups = [];
    }
}
