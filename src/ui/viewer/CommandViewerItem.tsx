import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { t } from "i18next";

import type { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import { getDeviceModes } from "@/services/utils";
import BindingEditorModal from "@/ui/modals/BindingEditorModal";
import ChooseIconModal from "@/ui/modals/ChooseIconModal";
import { reportSaveError } from "@/ui/reportSaveError";
import { CommandComponent } from "@/ui/viewer/CommandComponent";

import ObsidianIcon from "../components/obsidianIconComponent";
import { CommandViewerItemProps } from "./types";

/**
 * Renders a sortable command item in the viewer.
 * Integrates with dnd-kit for drag-and-drop functionality.
 */
export function CommandViewerItem({
    id,
    command,
    depth,
    indentationWidth,
    indicator,
    collapsed,
    onCollapse,
    onRemove,
    plugin,
    childCount,
    clone,
}: CommandViewerItemProps) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id,
        data: {
            depth,
            indentationWidth,
            command,
        },
    });

    const addCommand = useSettingStore((state) => state.addCommand);
    const updateCommand = useSettingStore((state) => state.updateCommand);

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : undefined,
        "--depth": depth,
        "--indentation-width": `${indentationWidth}px`,
    };

    const saveCommand = (updates: Partial<SlashCommand>): void => {
        void updateCommand(command.id, updates).catch(reportSaveError);
    };

    const handleAddChild = async (): Promise<void> => {
        const child = await new BindingEditorModal(plugin).awaitSelection();
        if (child) await addCommand({ ...child, parentId: command.id });
    };

    return (
        <div
            ref={setNodeRef}
            className={`cmdr-command-wrapper cmdr-sortable-item ${clone ? "cmdr-clone" : ""}`}
            style={style}
            data-id={id}
            inert={clone}
        >
            <ObsidianIcon
                icon="grip-vertical"
                aria-label={t("bindings.move", { name: command.name })}
                className="setting-editor-extra-setting-button cmdr-drag-handle-icon"
                {...attributes}
                {...listeners}
            />
            <CommandComponent
                pair={command}
                plugin={plugin}
                handleRemove={onRemove}
                handleNewIcon={(): void => {
                    new ChooseIconModal(plugin, (icon) => saveCommand({ icon })).open();
                }}
                handleDeviceModeChange={(): void => {
                    const modes = getDeviceModes(plugin.app.appId);
                    const nextIndex = (modes.indexOf(command.mode ?? "any") + 1) % modes.length;
                    saveCommand({ mode: modes[nextIndex] });
                }}
                handleTriggerModeChange={(): void => {
                    const modes = ["anywhere", "newline", "inline"];
                    const nextIndex =
                        (modes.indexOf(command.triggerMode ?? "anywhere") + 1) % modes.length;
                    saveCommand({ triggerMode: modes[nextIndex] });
                }}
                handleUpdateCommand={saveCommand}
                handleAddChild={() => void handleAddChild().catch(reportSaveError)}
                isCollapsed={collapsed}
                handleCollapse={onCollapse}
            />

            {indicator && isDragging && childCount && childCount > 0 ? (
                <div className="cmdr-children-count">{childCount}</div>
            ) : null}
        </div>
    );
}
