import { ReactElement } from "react";
import { useTranslation } from "react-i18next";

import { useSettingStore } from "@/data/stores/useSettingStore";
import ObsidianIcon from "@/ui/components/obsidianIconComponent";
import BindingEditorModal from "@/ui/modals/BindingEditorModal";
import ConfirmCommandModal from "@/ui/modals/ConfirmCommandModal";
import { reportSaveError } from "@/ui/reportSaveError";

async function handleAddCommand(): Promise<void> {
    const { plugin, addCommand } = useSettingStore.getState();
    if (!plugin) return;

    const command = await new BindingEditorModal(plugin).awaitSelection();
    if (command) await addCommand(command);
}

async function handleRestoreDefault(): Promise<void> {
    const { plugin, restoreDefault } = useSettingStore.getState();
    if (!plugin) return;

    const choice = await ConfirmCommandModal.ask(plugin.app, "restore");
    if (choice === "confirm") await restoreDefault();
}

function RestoreButton(): ReactElement {
    const { t } = useTranslation();
    return (
        <ObsidianIcon
            className="cmdr-icon clickable-icon"
            icon="rotate-ccw"
            size="var(--icon-m)"
            aria-label={t("bindings.restore_default")}
            onClick={() => void handleRestoreDefault().catch(reportSaveError)}
        />
    );
}

export function CommandViewerToolsBottom(): ReactElement {
    const { t } = useTranslation();
    return (
        <div className="cmdr-viewer-tools-bottom">
            <button
                className="mod-cta"
                onClick={() => void handleAddCommand().catch(reportSaveError)}
            >
                {t("bindings.add")}
            </button>
            <RestoreButton />
        </div>
    );
}

export function CommandViewerToolsBar(): ReactElement {
    const { t } = useTranslation();
    return (
        <div className="cmdr-viewer-tools-bar">
            <ObsidianIcon
                className="cmdr-icon clickable-icon"
                icon="plus-circle"
                size="var(--icon-m)"
                aria-label={t("bindings.add")}
                onClick={() => void handleAddCommand().catch(reportSaveError)}
            />
            <RestoreButton />
        </div>
    );
}
