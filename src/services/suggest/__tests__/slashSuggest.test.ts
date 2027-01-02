import type { EditorSuggestContext } from "obsidian";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getVisibleCommandsMock = vi.fn();
const settings = {
    queryPattern: buildQueryPattern("/", [], false),
    triggerOnlyOnNewLine: false,
};

vi.mock("i18next", () => ({ t: (key: string) => key }));

vi.mock("@/data/stores/useSettingStore", () => ({
    useSettingStore: {
        getState: () => ({
            getVisibleCommands: getVisibleCommandsMock,
            settings,
        }),
    },
}));

import { SlashCommand } from "@/data/models/SlashCommand";
import { buildQueryPattern } from "@/services/search";
import { noticeMessages } from "@/test/mocks/obsidian";

import { SlashSuggester } from "../slashSuggest";

function createCommand(overrides: Partial<SlashCommand> = {}): SlashCommand {
    return {
        id: "test:command",
        action: "test:command",
        icon: "terminal",
        name: "Test command",
        ...overrides,
    };
}

function createPlugin() {
    return {
        register: vi.fn(),
        app: {
            workspace: { activeEditor: null },
            keymap: { pushScope: vi.fn(), popScope: vi.fn() },
            commands: {
                commands: {
                    "test:command": { id: "test:command", name: "Test command" },
                },
                executeCommandById: vi.fn(),
            },
        },
    } as any;
}

function setupTrigger(query = "rename") {
    const plugin = createPlugin();
    const suggester = new SlashSuggester(plugin);
    const editor = { replaceRange: vi.fn() };
    plugin.app.workspace.activeEditor = { editor, file: null };
    suggester.context = {
        editor,
        start: { line: 0, ch: 0 },
        end: { line: 0, ch: query.length + 1 },
        file: null,
        query,
    } as unknown as EditorSuggestContext;
    getVisibleCommandsMock.mockReturnValue([createCommand({ name: "Rename heading" })]);
    const [result] = suggester.getSuggestions(suggester.context);
    const confirm = () => suggester.selectSuggestion(result);
    return { plugin, suggester, editor, confirm };
}

// Obsidian closes the popover when onTrigger returns null or there are no results.
function setupTyping() {
    const plugin = createPlugin();
    const suggester = new SlashSuggester(plugin);
    let line = "";
    const editor = { getLine: () => line, replaceRange: vi.fn() };
    plugin.app.workspace.activeEditor = { editor, file: null };
    getVisibleCommandsMock.mockReturnValue([createCommand({ name: "Open daily note" })]);
    const edit = (before: string, after = "") => {
        line = before + after;
        const trigger = suggester.onTrigger({ line: 0, ch: before.length }, editor as any, null);
        suggester.context = trigger
            ? ({ ...trigger, editor, file: null } as unknown as EditorSuggestContext)
            : null;
        const results = suggester.context ? suggester.getSuggestions(suggester.context) : [];
        if (!results.length) {
            suggester.close();
            suggester.context = null;
        }
        return results;
    };
    return { editor, edit, suggester };
}

describe("typing a multi-word query", () => {
    beforeEach(() => vi.stubGlobal("activeDocument", document));
    afterEach(() => {
        vi.unstubAllGlobals();
        settings.triggerOnlyOnNewLine = false;
        settings.queryPattern = buildQueryPattern("/", [], false);
    });

    it("resumes across single spaces and consumes only the confirmed query", () => {
        const { edit, editor, suggester } = setupTyping();
        edit("前文：/open", "后文");
        expect(edit("前文：/open ", "后文")).toEqual([]);
        edit("前文：/open daily", "后文");
        edit("前文：/open daily ", "后文");
        expect(edit("前文：/open daily", "后文")).toHaveLength(1);
        edit("前文：/open daily ", "后文");
        const [result] = edit("前文：/open daily n", "后文");
        expect(result.match.matches).toEqual([
            [0, 4],
            [5, 10],
            [11, 12],
        ]);
        suggester.selectSuggestion(result);
        expect(editor.replaceRange).toHaveBeenCalledExactlyOnceWith(
            "",
            { line: 0, ch: 3 },
            { line: 0, ch: 16 }
        );
    });

    it("respects Escape, a second space and a new trigger", () => {
        const { edit, suggester } = setupTyping();
        edit("/open");
        edit("/open ");
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        expect(edit("/open d")).toEqual([]);
        edit("/open");
        edit("/open ");
        expect(edit("/open  ")).toEqual([]);
        expect(edit("/open  d")).toEqual([]);
        edit("/open");
        edit("/open ");
        edit("/open /open");
        expect(suggester.context?.start.ch).toBe(6);
    });

    it("allows immediate correction of a typo, not a search through later prose", () => {
        const { edit } = setupTyping();
        edit("/open");
        edit("/open ");
        edit("/open d");
        expect(edit("/open dx")).toEqual([]);
        expect(edit("/open d")).toHaveLength(1);
        expect(edit("/open dx")).toEqual([]);
        expect(edit("/open dx now")).toEqual([]);
        expect(edit("/open d")).toEqual([]);
    });

    it("does not absorb existing text by moving the cursor or accepting a stale result", () => {
        const { edit, editor, suggester } = setupTyping();
        edit("/open", " daily");
        edit("/open ", "daily");
        expect(edit("/open d", "aily")).toEqual([]);
        const [result] = edit("/open");
        editor.getLine = () => "ordinary text";
        suggester.selectSuggestion(result);
        expect(editor.replaceRange).not.toHaveBeenCalled();
    });

    it("preserves the line-start-only mode, including a literal space trigger", () => {
        const { edit, suggester } = setupTyping();
        settings.triggerOnlyOnNewLine = true;
        settings.queryPattern = buildQueryPattern(" ", [], false);
        expect(edit(" open daily")).toHaveLength(1);
        expect(suggester.context?.start.ch).toBe(0);
        expect(edit("note open daily")).toEqual([]);
    });
});

describe("SlashSuggester", () => {
    beforeEach(() => {
        getVisibleCommandsMock.mockReset();
        noticeMessages.length = 0;
    });

    it("detects inline slash queries and remembers the active file path", () => {
        const plugin = createPlugin();
        const suggester = new SlashSuggester(plugin);
        const editor = {
            getLine: () => "hello /open",
        };

        const trigger = suggester.onTrigger(
            { ch: 11, line: 0 },
            editor as any,
            { path: "Folder/Note.md" } as any
        );

        expect(trigger).toMatchObject({
            end: { ch: 11, line: 0 },
            query: "open",
            start: { ch: 6, line: 0 },
        });

        getVisibleCommandsMock.mockReturnValue([createCommand()]);
        suggester.getSuggestions({
            ...trigger!,
            editor: editor as any,
            file: null,
        } as any);

        expect(getVisibleCommandsMock).toHaveBeenCalledWith({
            filePath: "Folder/Note.md",
            onNewLine: false,
        });
    });

    it("returns null and clears file context when the trigger does not match", () => {
        const suggester = new SlashSuggester(createPlugin());
        const matchingEditor = {
            getLine: () => "hello /open",
        };
        const nonMatchingEditor = {
            getLine: () => "no trigger",
        };

        expect(
            suggester.onTrigger(
                { ch: 11, line: 0 },
                matchingEditor as any,
                {
                    path: "Folder/Note.md",
                } as any
            )
        ).not.toBeNull();
        expect(suggester.onTrigger({ ch: 10, line: 0 }, nonMatchingEditor as any, null)).toBeNull();

        getVisibleCommandsMock.mockReturnValue([createCommand()]);
        suggester.getSuggestions({
            editor: nonMatchingEditor as any,
            end: { ch: 0, line: 0 },
            file: null,
            query: "",
            start: { ch: 0, line: 0 },
        } as any);

        expect(getVisibleCommandsMock).toHaveBeenCalledWith({
            filePath: null,
            onNewLine: true,
        });
    });

    it("keeps commands accessible without group controls and preserves search ties", () => {
        const table = createCommand({ id: "table", name: "Table" });
        const task = createCommand({ id: "task", name: "Task" });
        const tags = createCommand({ id: "tags", name: "Tags" });
        const group = createCommand({
            name: "Table tools",
            isGroup: true,
            children: [table, task],
        });
        getVisibleCommandsMock.mockReturnValue([group, tags]);
        const suggester = new SlashSuggester(createPlugin());
        const suggestions = (query: string) =>
            suggester
                .getSuggestions({ query, start: { ch: 0, line: 0 } } as EditorSuggestContext)
                .map(({ item }) => item);

        expect(suggestions("")).toEqual([table, task, tags]);
        expect(suggestions("ta")).toEqual([task, tags, table]);
        expect(suggestions("table")).toEqual([table]);
    });

    it("checks the chosen command after removing the typed trigger", () => {
        const { plugin, editor, confirm } = setupTrigger();
        const commands = plugin.app.commands;
        commands.canExecute = vi.fn(() => editor.replaceRange.mock.calls.length === 1);
        confirm();
        expect(editor.replaceRange).toHaveBeenCalledExactlyOnceWith(
            "",
            { ch: 0, line: 0 },
            { ch: 7, line: 0 }
        );
        expect(commands.canExecute).toHaveBeenCalledOnce();
        expect(commands.executeCommandById).toHaveBeenCalledExactlyOnceWith("test:command");
    });

    it("reports an unavailable choice without trying to run it or rewriting the query", () => {
        const { plugin, editor, confirm } = setupTrigger();
        plugin.app.commands.canExecute = () => false;
        confirm();
        expect(editor.replaceRange).toHaveBeenCalledOnce();
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
        expect(noticeMessages).toEqual(["suggest.unavailable"]);
    });

    it("leaves the query intact if the command was unregistered", () => {
        const { plugin, editor, confirm } = setupTrigger();
        delete plugin.app.commands.commands["test:command"];
        confirm();
        expect(editor.replaceRange).not.toHaveBeenCalled();
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
        expect(noticeMessages).toEqual(["suggest.unavailable"]);
    });

    it("leaves both editors alone after switching panes", () => {
        const { plugin, editor, confirm } = setupTrigger();
        plugin.app.workspace.activeEditor = { editor: {}, file: null };
        confirm();
        expect(editor.replaceRange).not.toHaveBeenCalled();
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
    });

    it("ignores the previous result when the current query has no matches", () => {
        const { plugin, suggester, editor, confirm } = setupTrigger();
        expect(suggester.getSuggestions({ ...suggester.context!, query: "renamex" })).toEqual([]);
        confirm();
        expect(editor.replaceRange).not.toHaveBeenCalled();
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
    });

    it("browses a group without consuming the trigger and searches across groups on input", () => {
        const plugin = createPlugin();
        const suggester = new SlashSuggester(plugin);
        const replaceRange = vi.fn();
        const showSuggestions = vi.fn();
        const setSelectedItem = vi.fn();
        Object.assign(suggester, { showSuggestions, suggestions: { setSelectedItem } });
        const child = createCommand({ id: "wiki", name: "Wikipedia" });
        const group = createCommand({ isGroup: true, name: "Search", children: [child] });
        const table = createCommand({ id: "table", name: "Table" });
        getVisibleCommandsMock.mockReturnValue([group, table]);
        suggester.context = {
            editor: { replaceRange },
            query: "",
            start: { ch: 0, line: 0 },
        } as unknown as EditorSuggestContext;

        const results = suggester.getSuggestions(suggester.context);
        expect(results.map(({ item }) => item)).toEqual([group, table]);
        suggester.selectSuggestion(results[0]);

        expect(replaceRange).not.toHaveBeenCalled();
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
        expect(showSuggestions).toHaveBeenCalledWith([
            expect.objectContaining({ item: group }),
            expect.objectContaining({ item: child }),
        ]);
        expect(setSelectedItem).toHaveBeenCalledWith(1, null);
        const matches = suggester.getSuggestions({ ...suggester.context, query: "table" });
        expect(matches.map(({ item }) => item)).toEqual([table]);
        expect(plugin.app.keymap.popScope).toHaveBeenCalledOnce();
    });

    it("requires a fresh Enter press to run the first command after opening a group", () => {
        const { plugin, suggester, editor } = setupTrigger("");
        const { replaceRange } = editor;
        const showSuggestions = vi.fn();
        Object.assign(suggester, { showSuggestions, suggestions: { setSelectedItem: vi.fn() } });
        const child = createCommand();
        getVisibleCommandsMock.mockReturnValue([
            createCommand({ id: "group", isGroup: true, children: [child] }),
        ]);
        const [group] = suggester.getSuggestions(suggester.context!);
        suggester.selectSuggestion(group, new KeyboardEvent("keydown", { key: "Enter" }));
        const first = showSuggestions.mock.calls[0][0][1];
        suggester.selectSuggestion(
            first,
            new KeyboardEvent("keydown", { key: "Enter", repeat: true })
        );

        expect(replaceRange).not.toHaveBeenCalled();
        expect(plugin.app.commands.executeCommandById).not.toHaveBeenCalled();
        expect(plugin.app.keymap.popScope).not.toHaveBeenCalled();

        suggester.selectSuggestion(first, new KeyboardEvent("keydown", { key: "Enter" }));
        expect(replaceRange).toHaveBeenCalledOnce();
        expect(plugin.app.commands.executeCommandById).toHaveBeenCalledOnce();
        expect(plugin.app.keymap.popScope).toHaveBeenCalledOnce();
    });

    it("renders a command synchronously for a bare slash with no fuzzy match", () => {
        const suggester = new SlashSuggester(createPlugin());
        getVisibleCommandsMock.mockReturnValue([createCommand()]);
        const [result] = suggester.getSuggestions({
            query: "",
            start: { ch: 0, line: 0 },
        } as EditorSuggestContext);
        const el = document.createElement("div");

        suggester.renderSuggestion(result, el);

        expect(el.textContent).toBe("Test command");
        expect(el.querySelector(".suggestion-highlight")).toBeNull();
    });

    it("fills a suggestion before returning, so empty items are never painted", () => {
        const suggester = new SlashSuggester(createPlugin());
        const el = document.createElement("div");

        suggester.renderSuggestion(
            {
                item: createCommand({ action: undefined, isGroup: true, name: "Group" }),
                match: null,
            } as any,
            el
        );

        expect(el.textContent).toBe("Group");
    });
});
