import { t } from "i18next";
import { Setting, type SettingDefinitionRender, type ValueComponent } from "obsidian";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";

import type { CommanderSettings } from "@/data/models/Settings";
import { useSettingStore } from "@/data/stores/useSettingStore";
import type SlashCommanderPlugin from "@/main";
import { isTriggerInConflicts } from "@/services/utils";
import { SettingCollapserWithTools } from "@/ui/components/SettingHeaders";
import TriggerViewer from "@/ui/components/TriggerViewerComponent";
import { reportSaveError } from "@/ui/reportSaveError";
import { CommandViewer, CommandViewerToolsBar } from "@/ui/viewer";

export interface SettingsRow extends SettingDefinitionRender {
    render: (setting: Setting) => () => void;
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

export function getSettingsRows(plugin: SlashCommanderPlugin): SettingsRow[] {
    // Obsidian reapplies visibility after render. Subscriptions keep both views in sync after that.
    const showConflict = () => isTriggerInConflicts(plugin);
    const showExtra = () => useSettingStore.getState().settings.useExtraTriggers;
    return [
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
            name: t("triggers.command.title"),
            desc: t("triggers.command.detail"),
            render: (setting) => {
                let unsubscribe: () => void;
                setting.addText((control) => {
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
        {
            name: t("bindings.title"),
            aliases: [t("bindings.add"), t("bindings.edit"), t("bindings.restore_default")],
            render: (setting) =>
                renderEditor(
                    setting,
                    <SettingCollapserWithTools
                        title={t("bindings.title")}
                        tools={<CommandViewerToolsBar />}
                    >
                        <CommandViewer plugin={plugin} />
                    </SettingCollapserWithTools>
                ),
        },
    ];
}

// Standalone modals and older versions of Obsidian render the same rows directly.
export function renderSettings(container: HTMLElement, plugin: SlashCommanderPlugin): () => void {
    container.createEl("h2", { text: t("settings.general") });
    const cleanups = getSettingsRows(plugin).map((row) => {
        const setting = new Setting(container).setName(row.name);
        if (row.desc) setting.setDesc(row.desc);
        return row.render(setting);
    });
    return () => {
        cleanups.forEach((cleanup) => cleanup());
        container.empty();
    };
}
