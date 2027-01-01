import { t } from "i18next";
import { type FuzzyMatch, renderMatches, setIcon, setTooltip } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import type SlashCommanderPlugin from "@/main";
import {
    getCommandSourceName,
    getObsidianCommand,
    isCommandGroup,
    isCommandNameUniqueInItems,
} from "@/services/command";

function showClippedDescription(this: HTMLElement): void {
    if (this.scrollHeight > this.clientHeight) {
        setTooltip(this, this.getText(), { placement: "right" });
    }
}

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
        if (back) {
            el.setAttribute("aria-label", t("suggest.back", { name: item.name }));
            row.addClass("cmdr-suggest-back");
            row.createEl("span", { text: t("suggest.back_label") });
        }
        row.createEl("span", { cls: "cmdr-suggest-group-name", text: item.name });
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

    if (showSourcesForDuplicates && !isCommandNameUniqueInItems(item, renderedItems)) {
        title.createEl("span", {
            cls: "cmdr-suggest-item-source",
            text: ` ${getCommandSourceName(plugin, command)}`,
        });
    }
    if (showDescriptions) {
        const description = row.createDiv({
            cls: "cmdr-suggest-item-description",
            text: command.name,
        });
        description.addEventListener("pointerover", showClippedDescription);
    }
}
