import "@testing-library/jest-dom/vitest";

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS } from "@/data/constants/defaultSettings";
import { useSettingStore } from "@/data/stores/useSettingStore";
import i18n from "@/i18n";
import type SlashCommanderPlugin from "@/main";
import { iconCalls, noticeMessages } from "@/test/mocks/obsidian";
import { Bindings } from "@/ui/viewer/Bindings";
import { CommandViewer } from "@/ui/viewer/CommandViewer";
import { CommandViewerToolsBar } from "@/ui/viewer/CommandViewerTools";

function setup() {
    const saveData = vi.fn().mockResolvedValue(undefined);
    const plugin = {
        app: {
            commands: { commands: {} },
            keymap: { pushScope: vi.fn(), popScope: vi.fn() },
        },
        saveData,
    } as unknown as SlashCommanderPlugin;
    useSettingStore.setState({
        plugin,
        settings: {
            ...DEFAULT_SETTINGS,
            bindings: [{ id: "test", name: "Group", isGroup: true, icon: "folder" }],
        },
    });
    return { plugin, saveData };
}

describe("Command viewer", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        iconCalls.length = 0;
        noticeMessages.length = 0;
        useSettingStore.setState(useSettingStore.getInitialState());
    });

    it("keeps the binding actions available when the list is collapsed", () => {
        const { plugin, saveData } = setup();
        render(<Bindings plugin={plugin} />);
        const toggle = screen.getByRole("button", { name: i18n.t("bindings.title") });
        const add = { name: i18n.t("bindings.add") };
        const restore = { name: i18n.t("bindings.restore_default") };

        expect(screen.getAllByRole("button", add)).toHaveLength(2);
        expect(screen.getByRole("button", restore)).toBeVisible();
        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute("aria-expanded", "false");
        expect(screen.getByText("Group")).not.toBeVisible();
        expect(screen.getByRole("button", add)).toBeVisible();
        expect(screen.getByRole("button", restore)).toBeVisible();

        fireEvent.click(toggle);
        expect(screen.getByText("Group")).toBeVisible();
        expect(saveData).not.toHaveBeenCalled();
    });

    it("keeps an inline rename as a draft until Enter confirms the finished text", () => {
        const { plugin, saveData } = setup();
        render(<CommandViewer plugin={plugin} />);

        fireEvent.click(screen.getByText("Group"));
        const input = screen.getByRole("textbox");
        fireEvent.input(input, { target: { value: "新分组" } });
        fireEvent.keyDown(input, { key: "Enter", isComposing: true });
        expect(input).toHaveValue("新分组");
        expect(saveData).not.toHaveBeenCalled();

        fireEvent.keyDown(input, { key: "Enter" });
        expect(screen.getByText("新分组")).toHaveFocus();
        expect(saveData).toHaveBeenCalledOnce();
        expect(saveData.mock.calls[0][0]).toMatchObject({ bindings: [{ name: "新分组" }] });
    });

    it("keeps a group collapsed when another view edits its child", async () => {
        const { plugin } = setup();
        const { addCommand, updateCommand } = useSettingStore.getState();
        await addCommand({ id: "child", parentId: "test", name: "Child", icon: "file" });
        render(<CommandViewer plugin={plugin} />);

        fireEvent.click(screen.getByRole("button", { name: i18n.t("bindings.group.collapse") }));
        await act(async () => {
            await updateCommand("child", { name: "Updated child" });
        });
        expect(screen.queryByText("Updated child")).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: i18n.t("bindings.group.expand") }));
        expect(screen.getByText("Updated child")).toBeInTheDocument();
    });

    it("cleans up on cancel and saves a removal and its preference together", async () => {
        const { plugin, saveData } = setup();
        render(<CommandViewer plugin={plugin} />);
        const remove = screen.getByRole("button", { name: i18n.t("common.delete") });
        fireEvent.click(remove);
        const content = screen.getByText(
            i18n.t("modals.remove_command.detail_group")
        ).parentElement;
        fireEvent.click(screen.getByText(i18n.t("common.cancel")));
        expect(content).toBeEmptyDOMElement();
        expect(saveData).not.toHaveBeenCalled();

        fireEvent.click(remove);
        const added = { id: "other", name: "New group", isGroup: true, icon: "folder" };
        await act(() => useSettingStore.getState().addCommand(added));
        saveData.mockClear();

        fireEvent.click(screen.getByText(i18n.t("modals.remove_command.never_ask")));
        await waitFor(() => expect(saveData).toHaveBeenCalledOnce());
        expect(saveData).toHaveBeenCalledWith(
            expect.objectContaining({ bindings: [added], confirmDeletion: false })
        );
    });

    it("reports a failed save after confirming a restore", async () => {
        const { saveData } = setup();
        vi.spyOn(console, "error").mockImplementation(() => {});
        saveData.mockRejectedValueOnce(new Error("Write failed"));
        render(<CommandViewerToolsBar />);

        fireEvent.click(screen.getByRole("button", { name: i18n.t("bindings.restore_default") }));
        fireEvent.click(screen.getByText(i18n.t("bindings.restore_default")));
        await waitFor(() => expect(noticeMessages).toEqual([i18n.t("settings.save_failed")]));
    });
});
