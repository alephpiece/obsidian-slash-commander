import { t } from "i18next";
import {
    requireApiVersion,
    Setting,
    type SettingDefinitionGroup,
    type SettingDefinitionRender,
    SettingGroup,
    type ValueComponent,
} from "obsidian";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";

import type { CommanderSettings } from "@/data/models/Settings";
import { useSettingStore } from "@/data/stores/useSettingStore";
import type SlashCommanderPlugin from "@/main";
import { isTriggerInConflicts } from "@/services/utils";
import TriggerViewer from "@/ui/components/TriggerViewerComponent";
import { reportSaveError } from "@/ui/reportSaveError";
import { Bindings } from "@/ui/viewer/Bindings";

interface SettingsRow extends SettingDefinitionRender {
    render: (setting: Setting) => () => void;
}

export interface SettingsSection extends SettingDefinitionGroup {
    type: "group";
    items: SettingsRow[];
}

type ToggleKey =
    | "useExtraTriggers"
    | "triggerOnlyOnNewLine"
    | "showDescriptions"
    | "showSourcesForDuplicates"
    | "confirmDeletion";

// The settings tab and the command palette modal can be open at the same time.
function bindControl<K extends keyof CommanderSettings>(
    key: K,
    control: ValueComponent<CommanderSettings[K]> & {
        onChange(callback: (value: CommanderSettings[K]) => void): void;
    }
): () => void {
    control.onChange((value) => {
        const { settings, updateSettings } = useSettingStore.getState();
        // Obsidian toggles can echo setValue through onChange.
        if (settings[key] !== value) {
            void updateSettings({ [key]: value }).catch(reportSaveError);
        }
    });
    return useSettingStore.subscribe(
        (state) => state.settings[key],
        (value) => {
            if (control.getValue() !== value) control.setValue(value);
        },
        { fireImmediately: true }
    );
}

function toggle(key: ToggleKey): SettingsRow["render"] {
    return (setting) => {
        let unsubscribe: () => void;
        setting.addToggle((control) => {
            control.toggleEl.setAttribute("aria-label", setting.nameEl.textContent);
            unsubscribe = bindControl(key, control);
        });
        return () => unsubscribe();
    };
}

function renderEditor(setting: Setting, editor: ReactElement): () => void {
    // Keep the row as the search target. The editor supplies its own heading.
    setting.settingEl.empty();
    const root = createRoot(setting.settingEl.createDiv("cmdr-settings-editor"));
    root.render(editor);
    return () => root.unmount();
}

export function getSettingsGroups(plugin: SlashCommanderPlugin): SettingsSection[] {
    // Obsidian reapplies visibility after render. Subscriptions keep both views in sync after that.
    const showConflict = () => isTriggerInConflicts(plugin);
    const showExtra = () => useSettingStore.getState().settings.useExtraTriggers;
    const general: SettingsRow[] = [
        {
            name: t("triggers.command.title"),
            desc: t("triggers.command.detail"),
            render: (setting) => {
                let unsubscribe: () => void;
                setting.addText((control) => {
                    control.inputEl.setAttribute("aria-label", setting.nameEl.textContent);
                    unsubscribe = bindControl("mainTrigger", control);
                });
                return () => unsubscribe();
            },
        },
        {
            name: t("triggers.more.title"),
            desc: t("triggers.more.detail"),
            aliases: [t("triggers.extra.title")],
            render: toggle("useExtraTriggers"),
        },
        {
            name: t("triggers.extra.title"),
            searchable: false,
            visible: showExtra,
            render: (setting) => {
                const unmount = renderEditor(setting, <TriggerViewer />);
                const unsubscribe = useSettingStore.subscribe(
                    showExtra,
                    (visible) => setting.settingEl.toggle(visible),
                    { fireImmediately: true }
                );
                return () => {
                    unsubscribe();
                    unmount();
                };
            },
        },
        {
            name: t("triggers.conflict.title"),
            desc: t("triggers.conflict.detail"),
            searchable: false,
            visible: showConflict,
            render: ({ settingEl }) => {
                settingEl.addClass("cmdr-trigger-conflict");
                return useSettingStore.subscribe(
                    showConflict,
                    (visible) => settingEl.toggle(visible),
                    { fireImmediately: true }
                );
            },
        },
        {
            name: t("settings.newline_only"),
            desc: t("settings.newline_only.detail"),
            render: toggle("triggerOnlyOnNewLine"),
        },
        {
            name: t("settings.show_descriptions"),
            desc: t("settings.show_descriptions.detail"),
            render: toggle("showDescriptions"),
        },
        {
            name: t("settings.show_sources"),
            desc: t("settings.show_sources.detail"),
            render: toggle("showSourcesForDuplicates"),
        },
        {
            name: t("settings.ask_before_removing"),
            desc: t("settings.ask_before_removing.detail"),
            render: toggle("confirmDeletion"),
        },
    ];
    const bindings: SettingsRow = {
        name: t("bindings.title"),
        aliases: [t("bindings.add"), t("bindings.edit"), t("bindings.restore_default")],
        render: (setting) => renderEditor(setting, <Bindings plugin={plugin} />),
    };

    return [
        { type: "group", id: "general", items: general },
        { type: "group", id: "bindings", items: [bindings] },
    ];
}

// Standalone modals and older versions of Obsidian render the same rows directly.
export function renderSettings(container: HTMLElement, plugin: SlashCommanderPlugin): () => void {
    const cleanups = getSettingsGroups(plugin).flatMap(({ id, items }) => {
        let list = container;
        if (requireApiVersion("1.11.0")) {
            list = new SettingGroup(container).listEl;
        } else if (id === "general") {
            container.createEl("h2", { text: t("settings.general") });
        }
        return items.map((row) => {
            const setting = new Setting(list).setName(row.name);
            if (row.desc) setting.setDesc(row.desc);
            return row.render(setting);
        });
    });
    return () => {
        cleanups.forEach((cleanup) => cleanup());
        container.empty();
    };
}
