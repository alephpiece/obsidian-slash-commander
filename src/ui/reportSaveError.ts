import { t } from "i18next";
import { Notice } from "obsidian";

export function reportSaveError(error: unknown): void {
    console.error("Slash Commander could not save settings", error);
    new Notice(t("settings.save_failed"));
}
