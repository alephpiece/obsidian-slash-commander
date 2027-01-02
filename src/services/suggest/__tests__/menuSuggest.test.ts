import type { Editor, FuzzyMatch } from "obsidian";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("i18next", () => ({ t: (key: string) => key }));

import type { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import { iconCalls, noticeMessages } from "@/test/mocks/obsidian";

import { CommandMenuModal } from "../commandMenuModal";
import { MenuSuggest } from "../menuSuggest";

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
            workspace: { activeEditor: null },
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

const enter = (key = "Enter", repeat = false) =>
    new KeyboardEvent("keydown", { key, repeat, cancelable: true });

function setup(commands: SlashCommand[] = [createCommand()]) {
    const plugin = createPlugin();
    const editor = {
        getCursor: () => ({ line: 0, ch: 2 }),
        listSelections: () => [{}],
        posToOffset: () => 2,
        somethingSelected: () => false,
        hasFocus: () => true,
        focus: vi.fn(),
    } as unknown as Editor;
    plugin.app.workspace.activeEditor = { editor, file: null };
    const visible = vi.fn(() => commands);
    useSettingStore.setState({ getVisibleCommands: visible });

    const opened = vi.spyOn(CommandMenuModal.prototype, "open");
    const session = new MenuSuggest(plugin);
    session.open(editor, null);
    const current = () => opened.mock.contexts[opened.mock.contexts.length - 1] as CommandMenuModal;
    const modal = current();
    const chooser = {
        setSuggestions: vi.fn<(items: FuzzyMatch<SlashCommand>[]) => void>(),
        setSelectedItem: vi.fn(),
    };
    Object.assign(modal, { chooser });
    const render = (result: FuzzyMatch<SlashCommand>) => {
        const el = document.createElement("div");
        modal.renderSuggestion(result, el);
        return el;
    };
    return { session, modal, current, chooser, editor, visible, render, app: plugin.app };
}

describe("Command menu", () => {
    beforeEach(() => {
        vi.stubGlobal("activeDocument", document);
        vi.stubGlobal("activeWindow", window);
        noticeMessages.length = 0;
    });

    afterEach(() => {
        document.body.replaceChildren();
        iconCalls.length = 0;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        useSettingStore.setState(useSettingStore.getInitialState());
    });

    it("uses the original editor position and ranks before limiting the visible choices", () => {
        const group = createCommand({ action: undefined, isGroup: true, name: "Open" });
        const open = createCommand({ id: "test:open", name: "Open" });
        const note = createCommand({ id: "test:note" });
        const { modal, visible, app } = setup([group, note, open]);
        expect(visible).toHaveBeenCalledWith({
            filePath: null,
            onNewLine: false,
            checkAvailability: true,
        });
        modal.limit = 1;
        const results = modal.getSuggestions("open");
        expect(results.map(({ item }) => item)).toEqual([open, note]);
        modal.selectSuggestion(results[1], enter());
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
    });

    it("returns to the same group in place without running a command", () => {
        const child = createCommand({ name: "Child" });
        const group = createCommand({ isGroup: true, name: "Group", children: [child] });
        const { modal, chooser, app } = setup([createCommand(), group]);
        modal.selectSuggestion(modal.getSuggestions("")[1], enter());
        const rows = chooser.setSuggestions.mock.calls[0][0];
        expect(rows.map(({ item }) => item)).toEqual([group, child]);
        expect(chooser.setSelectedItem).toHaveBeenCalledWith(1, null);
        modal.selectSuggestion(rows[0], new MouseEvent("click"));
        expect(chooser.setSelectedItem).toHaveBeenLastCalledWith(1, null);
        expect(chooser.setSuggestions.mock.calls[1][0][1].item).toBe(group);
        expect(modal.inputEl.isConnected).toBe(true);
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
    });

    it.each(["Enter", "Tab"])("ignores held %s in a group and accepts a click", (key) => {
        const group = createCommand({ isGroup: true, children: [createCommand()] });
        const { modal, chooser, app } = setup([group]);
        modal.selectSuggestion(modal.getSuggestions("")[0], enter(key));
        const child = chooser.setSuggestions.mock.calls[0][0][1];
        modal.selectSuggestion(child, enter(key, true));
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
        modal.selectSuggestion(child, new MouseEvent("click"));
        expect(app.commands.executeCommandById).toHaveBeenCalledOnce();
    });

    it("distinguishes same-source actions in both search and the flat fallback", () => {
        const daily = createCommand();
        const weekly = createCommand({ id: "test:weekly", action: "plugin-one:weekly" });
        const { modal, render } = setup([
            createCommand({ id: "daily", name: "Daily", isGroup: true, children: [daily] }),
            createCommand({ id: "weekly", name: "Weekly", isGroup: true, children: [weekly] }),
        ]);
        const labels = (query: string) =>
            modal.getSuggestions(query).map((result) => render(result).textContent);
        const expected = ["Open note Daily", "Open note Weekly"];
        modal.selectSuggestion(modal.getSuggestions("")[1], enter());
        expect(labels("open")).toEqual(expected);

        Object.assign(modal, { chooser: undefined });
        expect(labels("")).toEqual(expected);
    });

    it("keeps the native prompt usable when the editor has no cursor geometry", () => {
        const { session, modal, current, editor, app } = setup();
        session.open(editor, null);
        const replacement = current();
        expect(modal.inputEl.isConnected).toBe(false);
        expect(replacement.containerEl.classList.contains("cmdr-anchored")).toBe(false);
        expect(replacement.inputEl.isConnected).toBe(true);
        replacement.selectSuggestion(replacement.getSuggestions("open")[0], enter());
        expect(app.commands.executeCommandById).toHaveBeenCalledExactlyOnceWith("plugin-one:open");
    });

    it("prefers the space below the cursor and keeps the input on the same side while filtering", () => {
        const { session, current, editor } = setup();
        vi.stubGlobal("activeWindow", { innerWidth: 1024, innerHeight: 900 });
        const rect = { left: 100, top: 470, bottom: 490 };
        Object.assign(editor, { cm: { coordsAtPos: () => rect } });
        session.open(editor, null);
        const below = current();
        expect(below.containerEl.classList.contains("cmdr-anchored")).toBe(true);
        expect(below.modalEl.classList.contains("cmdr-above")).toBe(false);
        expect(below.modalEl.style.getPropertyValue("--cmdr-anchor-y")).toBe("490px");

        Object.assign(rect, { top: 800, bottom: 820 });
        session.open(editor, null);
        const above = current();
        above.getSuggestions("open");
        expect(above.modalEl.classList.contains("cmdr-above")).toBe(true);
        expect(above.modalEl.style.getPropertyValue("--cmdr-anchor-y")).toBe("100px");
    });

    it("avoids singling out a target when the editor has multiple cursors", () => {
        const { session, current, editor } = setup();
        const coordsAtPos = vi.fn(() => ({ left: 10, top: 80, bottom: 100 }));
        Object.assign(editor, { cm: { coordsAtPos }, listSelections: () => [{}, {}] });
        session.open(editor, null);
        expect(coordsAtPos).not.toHaveBeenCalled();
        expect(current().containerEl.classList.contains("cmdr-anchored")).toBe(false);
    });

    it("measures the restored selection and clears its highlight when the menu is replaced", () => {
        const { session, current, editor, app } = setup();
        const highlights = new Map();
        vi.stubGlobal("CSS", { highlights });
        vi.stubGlobal(
            "Highlight",
            class {
                constructor(public range: Range) {}
            }
        );
        const text = document.body.appendChild(document.createTextNode("Selected text"));
        const range = document.createRange();
        range.selectNodeContents(text);
        const measured = Object.assign(range.cloneRange(), {
            getBoundingClientRect: () => new DOMRect(20, 100, 80, 60),
        });
        vi.spyOn(range, "cloneRange").mockReturnValue(measured);
        vi.spyOn(editor, "somethingSelected").mockReturnValueOnce(true);
        vi.mocked(editor.focus).mockImplementationOnce(() =>
            document.getSelection()!.addRange(range)
        );

        session.open(editor, null);
        expect(current().modalEl.style.getPropertyValue("--cmdr-anchor-y")).toBe("160px");
        expect(highlights.get("cmdr-target")?.range).toBe(measured);
        session.open(editor, null);
        expect(highlights.has("cmdr-target")).toBe(false);
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
    });

    it("explains an empty menu even before the user searches", () => {
        const { modal } = setup([]);
        expect(modal.getSuggestions("")).toEqual([]);
        expect(modal.emptyStateText).toBe("menu.empty");
    });

    it("rejects stale confirmation when a query has no results", () => {
        const { modal, app } = setup();
        const stale = modal.getSuggestions("open")[0];
        expect(modal.getSuggestions("no-such-command")).toEqual([]);
        expect(modal.emptyStateText).toBe("suggest.no_matches");
        modal.selectSuggestion(stale, enter());
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
        modal.selectSuggestion(modal.getSuggestions("open")[0], enter());
        expect(app.commands.executeCommandById).toHaveBeenCalledOnce();
    });

    it("rechecks the choice in the original editor if availability changes while searching", () => {
        const { modal, app, editor } = setup();
        app.commands.canExecute = vi.fn(() => false);
        modal.getSuggestions("o");
        const [result] = modal.getSuggestions("open");
        expect(app.commands.canExecute).not.toHaveBeenCalled();
        modal.selectSuggestion(result, enter());
        expect(app.commands.canExecute).toHaveBeenCalledOnce();
        expect(editor.focus).toHaveBeenCalledBefore(app.commands.canExecute);
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
        expect(noticeMessages).toEqual(["suggest.unavailable"]);
    });

    it("consumes confirmation, closes, then focuses before dispatching exactly once", () => {
        const { modal, app, editor } = setup();
        const key = enter();
        const result = modal.getSuggestions("open")[0];
        app.commands.executeCommandById.mockImplementation(() => {
            expect(key.defaultPrevented).toBe(true);
            expect(modal.inputEl.isConnected).toBe(false);
            expect(editor.focus).toHaveBeenCalledOnce();
        });
        modal.selectSuggestion(result, key);
        modal.selectSuggestion(result, enter());
        modal.close();
        expect(editor.focus).toHaveBeenCalledOnce();
        expect(app.commands.executeCommandById).toHaveBeenCalledExactlyOnceWith("plugin-one:open");
    });

    it("lets the IME handle confirmation and resumes after composition", () => {
        const { modal, app } = setup();
        const result = modal.getSuggestions("open")[0];
        modal.inputEl.dispatchEvent(new CompositionEvent("compositionstart"));
        expect(modal.modalEl.classList.contains("cmdr-composing")).toBe(true);
        modal.selectSuggestion(result, enter());
        modal.inputEl.dispatchEvent(new CompositionEvent("compositionend"));
        expect(modal.modalEl.classList.contains("cmdr-composing")).toBe(false);
        modal.selectSuggestion(
            result,
            new KeyboardEvent("keydown", { key: "Enter", isComposing: true })
        );
        modal.selectSuggestion(result, enter("Process"));
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
        expect(app.keymap.popScope).toHaveBeenCalledWith(app.keymap.pushScope.mock.calls[0][0]);
        modal.selectSuggestion(result, enter());
        expect(app.commands.executeCommandById).toHaveBeenCalledOnce();
    });

    it("cancels once and cleans up an unfinished composition without dispatching", () => {
        const { modal, editor, app } = setup();
        modal.inputEl.dispatchEvent(new CompositionEvent("compositionstart"));
        modal.close();
        modal.inputEl.dispatchEvent(new CompositionEvent("compositionend"));
        modal.close();
        expect(app.keymap.popScope).toHaveBeenCalledOnce();
        expect(editor.focus).toHaveBeenCalledOnce();
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
    });

    it("never steals focus or runs the previous choice after an editor change", () => {
        const { modal, editor, app } = setup();
        app.workspace.activeEditor = { editor: {}, file: null };
        modal.selectSuggestion(modal.getSuggestions("")[0], enter());
        expect(editor.focus).not.toHaveBeenCalled();
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
    });

    it("shuts down quietly when the plugin closes the menu", () => {
        const { modal, session, editor, app } = setup();
        session.close();
        expect(modal.inputEl.isConnected).toBe(false);
        expect(editor.focus).not.toHaveBeenCalled();
        expect(app.commands.executeCommandById).not.toHaveBeenCalled();
    });

    it("fills new rows immediately using current settings without updating old rows", () => {
        const { modal, render } = setup();
        const result = modal.getSuggestions("")[0];
        const previous = render(result);
        expect(previous.textContent).toBe("Open note");
        useSettingStore.setState({
            settings: { ...useSettingStore.getState().settings, showDescriptions: true },
        });
        expect(previous.querySelector(".cmdr-suggest-item-description")).toBeNull();
        expect(render(result).querySelector(".cmdr-suggest-item-description")?.textContent).toBe(
            "Open current note"
        );
    });
});
