import { TextComponent } from "obsidian";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("i18next", () => ({ t: (key: string) => key }));

import type { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import { iconCalls, noticeMessages } from "@/test/mocks/obsidian";

import { MenuSuggestionModal } from "../suggester";

function createCommand(overrides: Partial<SlashCommand> = {}): SlashCommand {
    return {
        action: "plugin-one:open",
        icon: "terminal",
        id: "test:command",
        name: "Open note",
        ...overrides,
    };
}

function createPlugin() {
    return {
        app: {
            commands: {
                commands: {
                    "plugin-one:open": { id: "plugin-one:open", name: "Open current note" },
                },
                executeCommandById: vi.fn(),
            },
            keymap: {
                popScope: vi.fn(),
                pushScope: vi.fn(),
            },
        },
    } as any;
}

function createModal(commands: SlashCommand[]) {
    const input = new TextComponent(document.body);
    const plugin = createPlugin();
    return {
        input,
        modal: new MenuSuggestionModal(plugin, input, commands),
        plugin,
    };
}

function getRenderedItems(modal: MenuSuggestionModal): SlashCommand[] {
    return (modal as unknown as { currentRenderedItems: SlashCommand[] }).currentRenderedItems;
}

describe("MenuSuggestionModal", () => {
    beforeEach(() => {
        noticeMessages.length = 0;
    });

    afterEach(() => {
        document.body.replaceChildren();
        iconCalls.length = 0;
        useSettingStore.setState(useSettingStore.getInitialState());
    });

    it("returns command names as fuzzy-search text", () => {
        const { modal } = createModal([createCommand({ name: "Open current note" })]);

        expect(modal.getItemText(createCommand({ name: "Open current note" }))).toBe(
            "Open current note"
        );
    });

    it("tracks rendered items from the current suggestion result window", () => {
        const command = createCommand({ id: "test:open", name: "Open note" });
        const group = createCommand({
            action: undefined,
            id: "test:group",
            isGroup: true,
            name: "Open group",
        });
        const { modal } = createModal([command, group]);

        expect(modal.getSuggestions("open").map(({ item }) => item.id)).toEqual([
            "test:open",
            "test:group",
        ]);
        expect(getRenderedItems(modal).map((item) => item.id)).toEqual([
            "test:open",
            "test:group",
        ]);
    });

    it("executes selected commands and ignores groups", () => {
        const command = createCommand({ action: "plugin-one:open" });
        const group = createCommand({ action: undefined, isGroup: true });
        const { modal, plugin } = createModal([command, group]);

        modal.onChooseItem(command);
        modal.onChooseItem(group);

        expect(plugin.app.commands.executeCommandById).toHaveBeenCalledOnce();
        expect(plugin.app.commands.executeCommandById).toHaveBeenCalledWith("plugin-one:open");
    });

    it("shows an invalid-command notice for commands without actions", () => {
        const command = createCommand({ action: undefined, isGroup: false });
        const { modal, plugin } = createModal([command]);

        modal.onChooseItem(command);

        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
        expect(noticeMessages).toEqual(["suggest.invalid_command"]);
    });

    it("closes the modal and removes the hidden input after selecting a suggestion", () => {
        const command = createCommand();
        const { input, modal, plugin } = createModal([command]);

        modal.open();
        modal.selectSuggestion({ item: command, match: null } as any);

        expect(plugin.app.commands.executeCommandById).toHaveBeenCalledWith("plugin-one:open");
        expect(plugin.app.keymap.popScope).toHaveBeenCalledOnce();
        expect(input.inputEl.isConnected).toBe(false);
    });

    it("discards the selection while the menu shows no matches", () => {
        const { input, modal, plugin } = createModal([createCommand()]);
        modal.open();
        input.inputEl.dispatchEvent(new Event("focus"));
        input.setValue("no-such-command");
        input.inputEl.dispatchEvent(new Event("input"));

        expect(modal.contentEl.textContent).toBe("suggest.no_matches");
        modal.suggester.useSelectedItem(new KeyboardEvent("keydown", { key: "Enter" }));
        modal.suggester.useSelectedItem(new KeyboardEvent("keydown", { key: "Tab" }));
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
        modal.suggester.setSelectedItem(1, true);

        input.setValue("open");
        input.inputEl.dispatchEvent(new Event("input"));
        expect(modal.contentEl.querySelector(".is-selected")?.textContent).toBe("Open note");
        modal.suggester.useSelectedItem(new KeyboardEvent("keydown", { key: "Enter" }));
        expect(plugin.app.commands.executeCommandById).toHaveBeenCalledOnce();
    });

    it("uses one keyboard scope and popper per open menu", () => {
        const { input, modal, plugin } = createModal([createCommand()]);
        modal.open();
        const popper = modal.popper!;
        const destroy = vi.spyOn(popper, "destroy");
        input.inputEl.dispatchEvent(new Event("focus"));
        input.setValue("open");
        input.inputEl.dispatchEvent(new Event("input"));
        expect(plugin.app.keymap.pushScope).toHaveBeenCalledOnce();
        expect(modal.popper).toBe(popper);

        modal.close();
        input.inputEl.dispatchEvent(new Event("blur"));
        expect(destroy).toHaveBeenCalledOnce();
        expect(plugin.app.keymap.popScope).toHaveBeenCalledOnce();

        modal.open();
        expect(modal.popper).not.toBe(popper);
        modal.close();
        expect(plugin.app.keymap.pushScope).toHaveBeenCalledTimes(2);
        expect(plugin.app.keymap.popScope).toHaveBeenCalledTimes(2);
    });

    it("applies changed settings to new results without updating discarded rows", async () => {
        const { modal } = createModal([createCommand()]);
        modal.open();
        modal.suggester.setSuggestions(modal.getSuggestions(""));
        const discarded = modal.suggester.suggestions[0];
        expect(discarded.textContent).toBe("Open note");
        modal.close();

        await useSettingStore.getState().updateSettings({ showDescriptions: true });

        expect(discarded.isConnected).toBe(false);
        expect(discarded.querySelector(".cmdr-suggest-item-description")).toBeNull();
        const fresh = document.createElement("div");
        modal.renderSuggestion(modal.getSuggestions("open")[0], fresh);
        expect(fresh.querySelector(".cmdr-suggest-item-description")?.textContent).toBe(
            "Open current note"
        );
    });

    it("fills a suggestion before returning, so empty items are never painted", () => {
        const { modal } = createModal([]);
        const el = document.createElement("div");

        modal.renderSuggestion(
            {
                item: createCommand({ action: undefined, isGroup: true, name: "Group" }),
                match: null,
            } as any,
            el
        );

        expect(el.textContent).toBe("Group");
    });
});
