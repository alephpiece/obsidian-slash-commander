import { t } from "i18next";
import { type Command, type FuzzyMatch, renderMatches, setIcon, setTooltip } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import type SlashCommanderPlugin from "@/main";
import {
    getCommandSourceName,
    getObsidianCommand,
    isCommandGroup,
    isCommandNameUniqueInItems,
} from "@/services/command";
import type { CommandMenu } from "@/services/suggest/commandMenu";

type MenuContext = Pick<CommandMenu, "renderedItems" | "group" | "searchGroups">;

function showClippedText(this: HTMLElement): void {
    if (this.scrollWidth > this.clientWidth) {
        setTooltip(this, this.textContent ?? "", {
            placement: "right",
            classes: ["cmdr-suggest-tooltip"],
        });
    } else {
        this.removeAttribute("aria-label");
    }
}

function duplicateLabel(
    plugin: SlashCommanderPlugin,
    item: SlashCommand,
    command: Command,
    menu: MenuContext
): string {
    const source = getCommandSourceName(plugin, command);
    const group = menu.searchGroups.find((group) => group.children?.includes(item));
    if (!group) return source;

    // A plugin name alone cannot distinguish matching commands in different groups.
    const sharedSource = menu.renderedItems.some((other) => {
        if (other.name !== item.name || group.children?.includes(other)) return false;
        const otherCommand = getObsidianCommand(plugin, other);
        return otherCommand && getCommandSourceName(plugin, otherCommand) === source;
    });
    return sharedSource ? group.name : source;
}

/**
 * Obsidian replaces rows on each query without a per-row teardown callback.
 * Fill the row synchronously and read settings without subscribing to them.
 */
export function renderSuggestionItem(
    el: HTMLElement,
    plugin: SlashCommanderPlugin,
    { item, match }: FuzzyMatch<SlashCommand>,
    menu: MenuContext
): void {
    el.empty();
    el.removeAttribute("aria-label");
    if (isCommandGroup(item)) {
        const row = el.createDiv("cmdr-suggest-item");
        const back = item === menu.group;
        setIcon(row.createDiv("cmdr-suggest-item-icon"), back ? "chevron-left" : item.icon);
        if (back) {
            el.setAttribute("aria-label", t("suggest.back", { name: item.name }));
            row.addClass("cmdr-suggest-back");
            row.createEl("span", { text: t("suggest.back_label") });
        }
        const name = row.createEl("span", { cls: "cmdr-suggest-group-name", text: item.name });
        name.addEventListener("pointerover", showClippedText);
        if (!back) setIcon(row.createDiv("cmdr-suggest-chevron"), "chevron-right");
        return;
    }

    const command = getObsidianCommand(plugin, item);
    if (!command) return;

    const { showDescriptions, showSourcesForDuplicates } = useSettingStore.getState().settings;
    const row = el.createDiv("cmdr-suggest-item");
    setIcon(row.createDiv("cmdr-suggest-item-icon"), item.icon);

    const title = row.createDiv("cmdr-suggest-content");
    renderMatches(title, item.name, match?.matches ?? null);

    if (showSourcesForDuplicates && !isCommandNameUniqueInItems(item, menu.renderedItems)) {
        title.createEl("span", {
            cls: "cmdr-suggest-item-source",
            text: ` ${duplicateLabel(plugin, item, command, menu)}`,
        });
    }
    if (showDescriptions) {
        const description = row.createDiv({
            cls: "cmdr-suggest-item-description",
            text: command.name,
        });
        description.addEventListener("pointerover", showClippedText);
    }
}
