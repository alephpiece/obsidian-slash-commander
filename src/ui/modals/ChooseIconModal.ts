import { t } from "i18next";
import { FuzzyMatch, FuzzySuggestModal, setIcon } from "obsidian";

import { ICON_LIST } from "@/data/constants/icons";
import type SlashCommanderPlugin from "@/main";

/**
 * Modal for choosing an icon for a command
 * Allows users to search and select from available icons
 */
export default class ChooseIconModal extends FuzzySuggestModal<string> {
    public constructor(
        plugin: SlashCommanderPlugin,
        private onSelect: (icon: string) => void
    ) {
        super(plugin.app);
        this.setPlaceholder(t("modals.bind.icon.placeholder"));

        this.setInstructions([
            {
                command: "↑↓",
                purpose: t("modals.to_navigate"),
            },
            {
                command: "↵",
                purpose: t("modals.to_save"),
            },
            {
                command: "esc",
                purpose: t("modals.to_cancel"),
            },
        ]);
    }

    public renderSuggestion(item: FuzzyMatch<string>, el: HTMLElement): void {
        el.addClass("mod-complex");
        const content = el.createDiv({ cls: "suggestion-content" });
        content
            .createDiv({ cls: "suggestion-title" })
            .setText(
                item.item
                    .replace(/-/g, " ")
                    .replace(/(^\w{1})|(\s+\w{1})/g, (letter) => letter.toUpperCase())
            );

        const aux = el.createDiv({ cls: "suggestion-aux" });
        const iconElement = aux.createSpan({ cls: "suggestion-flair" });
        setIcon(iconElement, item.item);
    }

    public getItems(): string[] {
        return ICON_LIST;
    }

    public getItemText(item: string): string {
        return item;
    }

    public onChooseItem(item: string): void {
        this.onSelect(item);
    }
}
