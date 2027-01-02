import { Modal } from "obsidian";

import type SlashCommanderPlugin from "@/main";
import { renderSettings } from "@/ui/settingsRows";

export default class SettingTabModal extends Modal {
    private cleanup?: () => void;

    public constructor(private plugin: SlashCommanderPlugin) {
        super(plugin.app);
        this.containerEl.addClass("cmdr-setting-modal");
    }

    public onOpen(): void {
        this.setTitle(this.plugin.manifest.name);
        this.cleanup = renderSettings(this.contentEl, this.plugin);
    }

    public onClose(): void {
        this.cleanup?.();
        this.cleanup = undefined;
    }
}
