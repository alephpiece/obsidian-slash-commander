import type { EditorSuggestContext } from "obsidian";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getVisibleCommandsMock = vi.fn();

vi.mock("@/data/stores/useSettingStore", () => ({
    useSettingStore: {
        getState: () => ({
            getVisibleCommands: getVisibleCommandsMock,
            settings: {
                queryPattern: new RegExp("^(?<fullQuery>/(?<commandQuery>.*))", "d"),
                triggerOnlyOnNewLine: false,
            },
        }),
    },
}));

import { SlashCommand } from "@/data/models/SlashCommand";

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
        app: {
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

describe("SlashSuggester", () => {
    beforeEach(() => {
        getVisibleCommandsMock.mockReset();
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

    it("removes the trigger text and executes selected commands", () => {
        const plugin = createPlugin();
        const suggester = new SlashSuggester(plugin);
        const replaceRange = vi.fn();

        suggester.context = {
            editor: { replaceRange },
            end: { ch: 6, line: 0 },
            file: null,
            query: "open",
            start: { ch: 0, line: 0 },
        } as any;

        suggester.selectSuggestion({
            item: createCommand({ action: "test:open" }),
            match: null,
        } as any);

        expect(replaceRange).toHaveBeenCalledWith("", { ch: 0, line: 0 }, { ch: 6, line: 0 });
        expect(plugin.app.commands.executeCommandById).toHaveBeenCalledWith("test:open");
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
        const plugin = createPlugin();
        const suggester = new SlashSuggester(plugin);
        const replaceRange = vi.fn();
        const showSuggestions = vi.fn();
        Object.assign(suggester, { showSuggestions, suggestions: { setSelectedItem: vi.fn() } });
        suggester.context = {
            editor: { replaceRange },
            query: "",
            start: { line: 0, ch: 0 },
            end: { line: 0, ch: 1 },
        } as unknown as EditorSuggestContext;
        const child = createCommand();
        getVisibleCommandsMock.mockReturnValue([
            createCommand({ id: "group", isGroup: true, children: [child] }),
        ]);
        const [group] = suggester.getSuggestions(suggester.context);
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
