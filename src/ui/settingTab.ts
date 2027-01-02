import { PluginSettingTab } from "obsidian";

import type SlashCommanderPlugin from "@/main";
import { getSettingsGroups, renderSettings, type SettingsSection } from "@/ui/settingsRows";

export default class CommanderSettingTab extends PluginSettingTab {
    private cleanup?: () => void;

    public constructor(private plugin: SlashCommanderPlugin) {
        super(plugin.app, plugin);
    }

    public getSettingDefinitions(): SettingsSection[] {
        return getSettingsGroups(this.plugin);
    }

    // Obsidian versions before 1.13 call display() instead of reading definitions.
    public display(): void {
        this.cleanup?.();
        this.cleanup = renderSettings(this.containerEl, this.plugin);
    }

    public hide(): void {
        this.cleanup?.();
        this.cleanup = undefined;
    }
}
