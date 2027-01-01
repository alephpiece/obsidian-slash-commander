import { t } from "i18next";
import { type FuzzyMatch, renderMatches, setIcon } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import type SlashCommanderPlugin from "@/main";
import {
    getCommandSourceName,
    getObsidianCommand,
    isCommandGroup,
    isCommandNameUniqueInItems,
} from "@/services/command";

/**
 * Obsidian replaces rows on each query without a per-row teardown callback.
 * Fill the row synchronously and read settings without subscribing to them.
 */
export function renderSuggestionItem(
    el: HTMLElement,
    plugin: SlashCommanderPlugin,
    { item, match }: FuzzyMatch<SlashCommand>,
    renderedItems: SlashCommand[],
    currentGroup?: SlashCommand
): void {
    el.empty();
    el.removeAttribute("aria-label");
    if (isCommandGroup(item)) {
        const row = el.createDiv("cmdr-suggest-item");
        const back = item === currentGroup;
        setIcon(row.createDiv("cmdr-suggest-item-icon"), back ? "chevron-left" : item.icon);
        row.createEl("span", { cls: "cmdr-suggest-group-name", text: item.name });
        if (back) {
            el.setAttribute("aria-label", t("suggest.back", { name: item.name }));
        } else {
            setIcon(row.createDiv("cmdr-suggest-chevron"), "chevron-right");
        }
        return;
    }

    const command = getObsidianCommand(plugin, item);
    if (!command) return;

    const { showDescriptions, showSourcesForDuplicates } = useSettingStore.getState().settings;
    const row = el.createDiv("cmdr-suggest-item");
    const icon = row.createDiv("cmdr-suggest-item-icon");
    setIcon(icon, item.icon);

    const content = row.createDiv("cmdr-suggest-content");
    const title = content.createDiv();
    renderMatches(title, item.name, match?.matches ?? null);

    if (showSourcesForDuplicates && !isCommandNameUniqueInItems(item, renderedItems)) {
        title.createEl("span", {
            cls: "cmdr-suggest-item-source",
            text: ` ${getCommandSourceName(plugin, command)}`,
        });
    }
    if (showDescriptions) {
        icon.addClass("is-large");
        content.createDiv({ cls: "cmdr-suggest-item-description", text: command.name });
    }
}
