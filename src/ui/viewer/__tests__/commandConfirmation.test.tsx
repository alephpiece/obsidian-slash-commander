import "@testing-library/jest-dom/vitest";

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS } from "@/data/constants/defaultSettings";
import { useSettingStore } from "@/data/stores/useSettingStore";
import i18n from "@/i18n";
import type SlashCommanderPlugin from "@/main";
import { iconCalls, noticeMessages } from "@/test/mocks/obsidian";
import { CommandViewer } from "@/ui/viewer/CommandViewer";
import { CommandViewerToolsBottom } from "@/ui/viewer/CommandViewerTools";

function setup() {
    const saveData = vi.fn().mockResolvedValue(undefined);
    const plugin = {
        app: { commands: { commands: {} } },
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

describe("Command confirmation", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        iconCalls.length = 0;
        noticeMessages.length = 0;
        useSettingStore.setState(useSettingStore.getInitialState());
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
        render(<CommandViewerToolsBottom />);

        fireEvent.click(screen.getByRole("button", { name: i18n.t("bindings.restore_default") }));
        fireEvent.click(screen.getByText(i18n.t("common.ok")));
        await waitFor(() => expect(noticeMessages).toEqual([i18n.t("settings.save_failed")]));
    });
});
