import "@/ui/styles/styles.scss";

import { Plugin } from "obsidian";

import registerCustomIcons from "@/assets/icons";
import { useSettingStore } from "@/data/stores/useSettingStore";
import i18n from "@/i18n"; // initialize i18n
import { MenuSuggest } from "@/services/suggest/menuSuggest";
import { SlashSuggester } from "@/services/suggest/slashSuggest";
import SettingTabModal from "@/ui/modals/SettingTabModal";
import CommanderSettingTab from "@/ui/settingTab";

export default class SlashCommanderPlugin extends Plugin {
    public readonly menuSuggest = new MenuSuggest(this);
    private storeUnsubscribe?: () => void;

    public async onload(): Promise<void> {
        // Initialize the Zustand state store
        useSettingStore.getState().setPlugin(this);
        await useSettingStore.getState().initialize();

        registerCustomIcons();

        // Register settings tab
        this.addSettingTab(new CommanderSettingTab(this));

        // Initialize plugin UI and commands
        this.initializePlugin();
    }

    private initializePlugin(): void {
        this.addCommand({
            name: i18n.t("settings.open"),
            id: "open-settings",
            callback: () => new SettingTabModal(this).open(),
        });

        // Research only. Keep existing hotkeys on B without writing a preference.
        for (const [id, label, layout] of [
            ["preview-standalone-a", "A", "compact"],
            ["open-standalone-menu", "B", "search"],
            ["preview-standalone-c", "C", "palette"],
        ] as const) {
            this.addCommand({
                id,
                name: `${i18n.t("standalone.menu.open")} · ${label} · ${i18n.t(`standalone.${layout}`)}`,
                editorCallback: (editor, context) =>
                    this.menuSuggest.open(editor, context.file, layout),
            });
        }

        this.registerEditorSuggest(new SlashSuggester(this));
    }

    public onunload(): void {
        this.menuSuggest.close();

        // Clean up Zustand store subscription
        this.storeUnsubscribe?.();
    }
}
