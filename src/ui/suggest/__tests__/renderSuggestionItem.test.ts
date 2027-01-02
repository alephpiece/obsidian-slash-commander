import "@testing-library/jest-dom/vitest";
import "@/i18n";

import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS } from "@/data/constants/defaultSettings";
import type { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import type SlashCommanderPlugin from "@/main";
import { iconCalls } from "@/test/mocks/obsidian";

import { renderSuggestionItem } from "../renderSuggestionItem";

const command: SlashCommand = {
    id: "test:command",
    action: "plugin-one:open",
    icon: "terminal",
    name: "Open note",
};
const duplicate = { ...command, id: "test:duplicate" };
const group = { ...command, id: "test:group", action: undefined, isGroup: true };
const plugin = {
    app: {
        commands: {
            commands: {
                "plugin-one:open": { id: "plugin-one:open", name: "Open current note" },
            },
        },
        plugins: { manifests: { "plugin-one": { name: "Plugin One" } } },
    },
} as unknown as SlashCommanderPlugin;

function menu(renderedItems: SlashCommand[]) {
    return { renderedItems, group: undefined, searchGroups: [] };
}

function render(item = command, visible = [item], matches: [number, number][] = []) {
    const el = document.createElement("div");
    renderSuggestionItem(el, plugin, { item, match: { matches, score: 0 } }, menu(visible));
    return el;
}

describe("renderSuggestionItem", () => {
    afterEach(() => {
        iconCalls.length = 0;
        useSettingStore.setState({ settings: DEFAULT_SETTINGS });
    });

    it("fills the command name and icon synchronously, treating names as text", () => {
        const el = render({ ...command, name: "<b>打开</b> 💡" });

        expect(el.textContent).toBe("<b>打开</b> 💡");
        expect(el.querySelector("b")).toBeNull();
        expect(el.querySelector(".cmdr-suggest-item-icon")).toHaveAttribute(
            "data-icon",
            "terminal"
        );
        expect(el.querySelector(".cmdr-suggest-item-description")).toBeNull();
    });

    it("highlights the matched ranges without changing the name", () => {
        const el = render(
            command,
            [command],
            [
                [0, 1],
                [5, 9],
            ]
        );

        expect(el.textContent).toBe("Open note");
        expect(
            Array.from(el.querySelectorAll(".suggestion-highlight"), (e) => e.textContent)
        ).toEqual(["O", "note"]);
    });

    it("only counts visible commands when deciding whether to show the source", () => {
        expect(render(command, [command, group]).textContent).toBe("Open note");
        expect(render(command, [command, duplicate]).textContent).toBe("Open note Plugin One");

        useSettingStore.setState({
            settings: { ...DEFAULT_SETTINGS, showSourcesForDuplicates: false },
        });
        expect(render(command, [command, duplicate]).textContent).toBe("Open note");
    });

    it("shows the group icon and a navigation arrow instead of a command description", () => {
        const el = render(group);
        expect(el.querySelector(".cmdr-suggest-group-name")).toHaveTextContent("Open note");
        expect(el.querySelector(".cmdr-suggest-content")).toBeNull();
        expect(iconCalls.map(({ icon }) => icon)).toEqual([group.icon, "chevron-right"]);
    });

    it("shows the Back label and the current group name as separate spans", () => {
        const el = document.createElement("div");
        renderSuggestionItem(
            el,
            plugin,
            { item: group, match: { matches: [], score: 0 } },
            { ...menu([group]), group }
        );

        const labels = el.querySelectorAll(".cmdr-suggest-back > span");
        expect(Array.from(labels, (label) => label.textContent)).toEqual(["Back", group.name]);
    });

    it("labels clipped text on hover and scopes its tooltip to the suggestion menu", () => {
        useSettingStore.setState({ settings: { ...DEFAULT_SETTINGS, showDescriptions: true } });
        for (const text of [
            render(group).querySelector<HTMLElement>(".cmdr-suggest-group-name")!,
            render(command).querySelector<HTMLElement>(".cmdr-suggest-item-description")!,
        ]) {
            let width = 80;
            Object.defineProperties(text, {
                scrollWidth: { value: 100 },
                clientWidth: { get: () => width },
            });
            expect(text).not.toHaveAttribute("aria-label");
            text.dispatchEvent(new Event("pointerover"));
            expect(text).toHaveAttribute("aria-label", text.textContent);
            expect(text).toHaveAttribute("data-tooltip-classes", "cmdr-suggest-tooltip");
            expect(text).not.toHaveAttribute("title");

            width = 100;
            text.dispatchEvent(new Event("pointerover"));
            expect(text).not.toHaveAttribute("aria-label");
        }
    });

    it("clears the previous content when a reused row's command is unavailable", () => {
        const el = render(command);
        const item = { ...command, action: "missing:command" };
        renderSuggestionItem(el, plugin, { item, match: { matches: [], score: 0 } }, menu([item]));
        expect(el).toBeEmptyDOMElement();
    });
});
