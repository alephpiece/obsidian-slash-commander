import type { Setting } from "obsidian";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useSettingStore } from "@/data/stores/useSettingStore";
import i18n from "@/i18n";
import type SlashCommanderPlugin from "@/main";

import CommanderSettingTab from "../settingTab";

function createTab() {
    const saveData = vi.fn().mockResolvedValue(undefined);
    const plugin = { app: {}, saveData } as unknown as SlashCommanderPlugin;
    useSettingStore.getState().setPlugin(plugin);
    return { tab: new CommanderSettingTab(plugin), saveData };
}

function fakeToggle() {
    let checked = false;
    let change: (value: boolean) => void;
    const toggle = {
        toggleEl: document.createElement("label"),
        getValue: () => checked,
        setValue(value: boolean) {
            checked = value;
            change?.(value);
        },
        onChange(handler: typeof change) {
            change = handler;
        },
    };
    const setting = {
        nameEl: document.createElement("div"),
        addToggle: (add: (control: typeof toggle) => void) => add(toggle),
    };
    return { ...toggle, setting: setting as unknown as Setting };
}

describe("Searchable settings", () => {
    afterEach(() => {
        useSettingStore.setState(useSettingStore.getInitialState());
    });

    it("indexes command actions and disabled extra triggers before opening the tab", () => {
        const { tab, saveData } = createTab();
        const groups = tab.getSettingDefinitions();
        const rows = groups
            .flatMap((group) => group.items)
            .filter((row) => row.searchable !== false);
        const matches = (term: string) =>
            rows
                .filter((row) => row.name === term || row.aliases?.includes(term))
                .map((row) => row.name);

        expect(groups[1].items.map((row) => row.name)).toEqual([i18n.t("bindings.title")]);
        expect(matches(i18n.t("bindings.add"))).toEqual([i18n.t("bindings.title")]);
        expect(matches(i18n.t("triggers.extra.title"))).toEqual([i18n.t("triggers.more.title")]);
        expect(tab.containerEl.childElementCount).toBe(0);
        expect(saveData).not.toHaveBeenCalled();
    });

    it("syncs open toggles without duplicate saves and stops updating closed ones", () => {
        const { tab, saveData } = createTab();
        const row = tab
            .getSettingDefinitions()
            .flatMap((group) => group.items)
            .find((row) => row.name === i18n.t("settings.ask_before_removing"))!;
        const first = fakeToggle();
        const second = fakeToggle();
        const closeFirst = row.render(first.setting);
        const closeSecond = row.render(second.setting);

        expect(first.getValue()).toBe(true);
        expect(saveData).not.toHaveBeenCalled();

        first.setValue(false);
        expect(second.getValue()).toBe(false);
        expect(saveData).toHaveBeenCalledOnce();
        expect(saveData).toHaveBeenCalledWith(expect.objectContaining({ confirmDeletion: false }));

        closeSecond();
        first.setValue(true);
        expect(second.getValue()).toBe(false);
        expect(saveData).toHaveBeenCalledTimes(2);
        closeFirst();
    });
});
