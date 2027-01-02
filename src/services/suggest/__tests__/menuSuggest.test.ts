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
                    "plugin-one:weekly": { id: "plugin-one:weekly", name: "Open weekly note" },
                },
                executeCommandById: vi.fn(),
            },
            plugins: { manifests: { "plugin-one": { name: "Plugin One" } } },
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

    it("ranks commands before applying the visible limit and skips group headings", () => {
        const group = createCommand({
            action: undefined,
            id: "test:group",
            isGroup: true,
            name: "Open",
        });
        const note = createCommand({ id: "test:note", name: "Open note" });
        const open = createCommand({ id: "test:open", name: "Open" });
        const { input, modal } = createModal([group, note, open]);
        modal.limit = 1;

        expect(modal.getSuggestions("open").map(({ item }) => item)).toEqual([open, note]);
        input.setValue("open");
        modal.onInputChanged();
        expect(modal.suggester.items.map(({ item }) => item)).toEqual([open]);
        modal.close();
    });

    it("returns to the selected group without closing the menu or running a command", () => {
        const first = createCommand({ name: "First" });
        const child = createCommand({ name: "Child" });
        const group = createCommand({ isGroup: true, name: "Group", children: [child] });
        const { input, modal, plugin } = createModal([first, group]);
        modal.onInputChanged();
        const results = modal.suggester.items;

        modal.selectSuggestion(results[1]);
        expect(modal.contentEl.querySelector(".is-selected")?.textContent).toBe("Child");
        modal.selectSuggestion(modal.suggester.items[0]);

        expect(modal.contentEl.querySelector(".is-selected")?.textContent).toBe("Group");
        expect(input.inputEl.isConnected).toBe(true);
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
        modal.close();
    });

    it.each(["Enter", "Tab"])("ignores held %s across group changes but accepts a click", (key) => {
        const nested = createCommand({ id: "nested", isGroup: true, children: [createCommand()] });
        const group = createCommand({ id: "group", isGroup: true, children: [nested] });
        const { modal, plugin } = createModal([group]);
        modal.onInputChanged();
        const confirm = (repeat: boolean) =>
            modal.suggester.useSelectedItem(new KeyboardEvent("keydown", { key, repeat }));
        confirm(false);
        confirm(true);
        expect(modal.suggester.items[modal.suggester.selectedItem].item).toBe(nested);
        confirm(false);
        confirm(true);
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
        modal.suggester.suggestions[modal.suggester.selectedItem].click();
        expect(plugin.app.commands.executeCommandById).toHaveBeenCalledOnce();
    });

    it("distinguishes same-source search results after leaving a group", () => {
        const daily = createCommand();
        const weekly = createCommand({ id: "test:weekly", action: "plugin-one:weekly" });
        const { input, modal } = createModal([
            createCommand({ id: "daily", name: "Daily", isGroup: true, children: [daily] }),
            createCommand({ id: "weekly", name: "Weekly", isGroup: true, children: [weekly] }),
        ]);

        modal.onInputChanged();
        modal.selectSuggestion(modal.suggester.items[1]);
        input.setValue("open");
        modal.onInputChanged();

        expect(modal.suggester.suggestions.map((row) => row.textContent)).toEqual([
            "Open note Daily",
            "Open note Weekly",
        ]);
        modal.close();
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
