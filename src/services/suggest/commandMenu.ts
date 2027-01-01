import { type App, type FuzzyMatch, Scope } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";
import { getFlattenedCommands } from "@/services/command";
import { matchCommands } from "@/services/search";

type Suggestion = FuzzyMatch<SlashCommand>;

/** A group is a browsing choice. Typing always starts a search across the visible tree. */
export class CommandMenu {
    public renderedItems: SlashCommand[] = [];
    private readonly parents: { group: SlashCommand; items: SlashCommand[] }[] = [];
    private readonly groupScope: Scope;

    public constructor(
        private readonly owner: { app: App; scope: Scope; limit: number },
        private readonly refresh: (suggestions: Suggestion[], index: number) => void
    ) {
        this.groupScope = new Scope(owner.scope);
        this.groupScope.register([], "Escape", () => {
            if (this.group) this.navigate(this.group);
            return false;
        });
    }

    public get group(): SlashCommand | undefined {
        return this.parents[this.parents.length - 1]?.group;
    }

    public getSuggestions(commands: SlashCommand[], query: string): Suggestion[] {
        this.reset();
        const candidates = query ? getFlattenedCommands(commands) : commands;
        const results = matchCommands(candidates, query);
        this.renderedItems = results.slice(0, this.owner.limit).map(({ item }) => item);
        return results;
    }

    public navigate(group: SlashCommand): void {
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
    }
}
