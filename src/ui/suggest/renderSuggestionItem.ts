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
    renderedItems: SlashCommand[]
): void {
    el.empty();
    if (isCommandGroup(item)) {
        el.createDiv("cmdr-suggest-item").createEl("span", {
            cls: "cmdr-suggest-group-name",
            text: item.name,
        });
        return;
    }

    const command = getObsidianCommand(plugin, item);
    if (!command) return;

    const { showDescriptions, showSourcesForDuplicates } = useSettingStore.getState().settings;
    const row = el.createDiv("cmdr-suggest-item");
    const icon = row.createDiv("cmdr-suggest-item-icon");
    setIcon(icon, item.icon);
    icon.style.setProperty(
        "--icon-size",
        showDescriptions ? "var(--icon-l) + 4px" : "var(--icon-l)"
    );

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
        content.createDiv({ cls: "cmdr-suggest-item-description", text: command.name });
    }
}
