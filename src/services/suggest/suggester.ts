// Credits go to https://github.com/liamcain/obsidian-periodic-notes
// and https://github.com/javalent/admonitions
import { createPopper, Instance as PopperInstance } from "@popperjs/core";
import { t } from "i18next";
import {
    App,
    FuzzyMatch,
    FuzzySuggestModal,
    Notice,
    Scope,
    SuggestModal,
    TextComponent,
} from "obsidian";

import { SlashCommand } from "@/data/models/SlashCommand";
import SlashCommanderPlugin from "@/main";
import { renderSuggestionItem } from "@/ui/suggest/renderSuggestionItem";

import { isCommandGroup } from "../command";
import { CommandMenu } from "./commandMenu";

export default class Suggester<T> {
    public owner: SuggestModal<T>;
    public items: T[] = [];
    public suggestions: HTMLDivElement[] = [];
    public selectedItem: number;
    public containerEl: HTMLElement;
    public constructor(owner: SuggestModal<T>, containerEl: HTMLElement, scope: Scope) {
        this.containerEl = containerEl;
        this.owner = owner;
        this.selectedItem = 0;
        containerEl.on("click", ".suggestion-item", this.onSuggestionClick.bind(this));
        containerEl.on("mousemove", ".suggestion-item", this.onSuggestionMouseover.bind(this));

        scope.register([], "ArrowUp", () => {
            this.setSelectedItem(this.selectedItem - 1, true);
            return false;
        });

        scope.register([], "ArrowDown", () => {
            this.setSelectedItem(this.selectedItem + 1, true);
            return false;
        });

        scope.register([], "Enter", (evt) => {
            this.useSelectedItem(evt);
            return false;
        });

        scope.register([], "Tab", (evt) => {
            this.useSelectedItem(evt);
            return false;
        });
    }
    public onSuggestionClick(event: MouseEvent, el: HTMLDivElement): void {
        event.preventDefault();
        if (!this.suggestions.length) return;

        const item = this.suggestions.indexOf(el);
        this.setSelectedItem(item, false);
        this.useSelectedItem(event);
    }

    public onSuggestionMouseover(event: MouseEvent, el: HTMLDivElement): void {
        if (!this.suggestions.length) return;
        const item = this.suggestions.indexOf(el);
        this.setSelectedItem(item, false);
    }
    public empty(): void {
        this.setSuggestions([]);
    }
    public setSuggestions(items: T[]): void {
        this.containerEl.empty();
        const els: HTMLDivElement[] = [];

        items.forEach((item) => {
            const suggestionEl = this.containerEl.createDiv("suggestion-item");
            this.owner.renderSuggestion(item, suggestionEl);
            els.push(suggestionEl);
        });
        this.items = items;
        this.suggestions = els;
        this.containerEl.scrollTop = 0;
        this.setSelectedItem(0, false);
    }
    public useSelectedItem(event: MouseEvent | KeyboardEvent): void {
        const currentValue = this.items[this.selectedItem];
        if (currentValue) {
            this.owner.selectSuggestion(currentValue, event);
        }
    }
    public wrap(value: number, size: number): number {
        return ((value % size) + size) % size;
    }
    public setSelectedItem(index: number, scroll: boolean): void {
        if (!this.suggestions.length) {
            this.selectedItem = 0;
            return;
        }
        const nIndex = this.wrap(index, this.suggestions.length);
        const prev = this.suggestions[this.selectedItem];
        const next = this.suggestions[nIndex];

        if (prev) prev.removeClass("is-selected");
        if (next) next.addClass("is-selected");

        this.selectedItem = nIndex;

        if (scroll) {
            next.scrollIntoView({ block: "nearest" });
        }
    }
}

export abstract class SuggestionModal<T> extends FuzzySuggestModal<T> {
    public items: T[] = [];
    public suggestions: HTMLDivElement[];
    public popper?: PopperInstance;
    public scope: Scope = new Scope();
    public suggester: Suggester<FuzzyMatch<T>>;
    public suggestEl: HTMLDivElement;
    public promptEl: HTMLDivElement;
    public emptyStateText = t("suggest.no_matches");
    public limit = 100;
    public constructor(app: App, inputEl: HTMLInputElement, items: T[]) {
        super(app);
        this.inputEl = inputEl;
        this.items = items;

        this.inputEl.addClass("cmdr-menu-input");
        this.suggestEl = createDiv("suggestion-container cmdr-menu");

        this.contentEl = this.suggestEl.createDiv("suggestion");

        this.suggester = new Suggester(this, this.contentEl, this.scope);

        this.scope.register([], "Escape", () => {
            this.inputEl.blur();
            return false;
        });

        this.inputEl.addEventListener("input", this.onInputChanged.bind(this));
        this.inputEl.addEventListener("focus", this.onInputChanged.bind(this));
        this.inputEl.addEventListener("blur", this.close.bind(this));
        this.suggestEl.addEventListener("mousedown", (event) => {
            event.preventDefault();
        });
    }
    public empty(): void {
        this.suggester.empty();
    }
    public onInputChanged(): void {
        const inputStr = this.modifyInput(this.inputEl.value);
        const suggestions = this.getSuggestions(inputStr);
        if (suggestions.length > 0) {
            this.suggester.setSuggestions(suggestions.slice(0, this.limit));
        } else {
            this.onNoSuggestion();
        }
        this.open();
    }

    public modifyInput(input: string): string {
        return input;
    }
    public onNoSuggestion(): void {
        this.empty();
        this.contentEl.createDiv({ cls: "suggestion-item", text: this.emptyStateText });
    }
    public open(): void {
        if (this.popper) {
            void this.popper.update();
            return;
        }
        this.app.keymap.pushScope(this.scope);

        this.inputEl.ownerDocument.body.appendChild(this.suggestEl);
        this.popper = createPopper(this.inputEl, this.suggestEl, {
            placement: "bottom-start",
            modifiers: [
                {
                    name: "flip",
                    options: {
                        fallbackPlacements: ["top"],
                    },
                },
            ],
        });
    }

    public close(): void {
        this.empty();
        if (this.popper) {
            this.app.keymap.popScope(this.scope);
            this.popper.destroy();
            this.popper = undefined;
        }

        this.suggestEl.detach();
    }
    public createPrompt(prompts: HTMLSpanElement[]): void {
        if (!this.promptEl) this.promptEl = this.suggestEl.createDiv("prompt-instructions");
        const prompt = this.promptEl.createDiv("prompt-instruction");
        for (const p of prompts) {
            prompt.appendChild(p);
        }
    }
    public abstract onChooseItem(item: T, evt: MouseEvent | KeyboardEvent): void;
    public abstract getItemText(arg: T): string;
    public abstract getItems(): T[];
}

export class MenuSuggestionModal extends SuggestionModal<SlashCommand> {
    private readonly menu = new CommandMenu(
        this,
        () => this.suggester.items[this.suggester.selectedItem]?.item,
        (results, index) => {
            this.suggester.setSuggestions(results);
            this.suggester.setSelectedItem(index, true);
            void this.popper?.update();
        }
    );

    public constructor(
        public plugin: SlashCommanderPlugin,
        input: TextComponent,
        items: SlashCommand[]
    ) {
        super(plugin.app, input.inputEl, items);
    }

    public getSuggestions(query: string): FuzzyMatch<SlashCommand>[] {
        return this.menu.getSuggestions(this.items, query);
    }
    public getItemText(item: SlashCommand): string {
        return item.name;
    }
    public onChooseItem(item: SlashCommand): void {
        if (item && !isCommandGroup(item)) {
            if (item.action) {
                this.plugin.app.commands.executeCommandById(item.action);
            } else {
                new Notice(t("suggest.invalid_command"));
            }
        }
    }
    public selectSuggestion(
        result: FuzzyMatch<SlashCommand>,
        event?: KeyboardEvent | MouseEvent
    ): void {
        const item = this.menu.select(result, event);
        if (!item) return;
        this.onChooseItem(item);
        this.close();
    }
    public close(): void {
        this.menu.reset();
        super.close();
        this.inputEl.remove();
    }
    public renderSuggestion(result: FuzzyMatch<SlashCommand>, el: HTMLElement): void {
        renderSuggestionItem(el, this.plugin, result, this.menu);
    }
    public getItems(): SlashCommand[] {
        return this.items;
    }
}
