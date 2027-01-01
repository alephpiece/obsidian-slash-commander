import {
    Announcements,
    closestCenter,
    DndContext,
    DragEndEvent,
    DragMoveEvent,
    DragOverEvent,
    DragOverlay,
    DragStartEvent,
    DropAnimation,
    MeasuringStrategy,
    PointerSensor,
    UniqueIdentifier,
    useSensor,
    useSensors,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import type { SlashCommand } from "@/data/models/SlashCommand";
import { useCommands, useSettingStore, useUpdateSettings } from "@/data/stores/useSettingStore";
import ConfirmCommandModal from "@/ui/modals/ConfirmCommandModal";
import { reportSaveError } from "@/ui/reportSaveError";
import {
    buildTree,
    commandsToTreeItems,
    CommandTreeItems,
    CommandViewerItem,
    CommandViewerProps,
    CommandViewerToolsBottom,
    flattenTree,
    getChildCount,
    getProjection,
    removeChildrenOf,
    removeItem,
    setProperty,
    treeItemsToCommands,
} from "@/ui/viewer";

// Measuring configuration
const measuring = {
    droppable: {
        strategy: MeasuringStrategy.Always,
    },
};

// Drop animation configuration
const dropAnimationConfig: DropAnimation = {
    keyframes({ transform }) {
        return [
            { opacity: 1, transform: CSS.Transform.toString(transform.initial) },
            {
                opacity: 0,
                transform: CSS.Transform.toString({
                    ...transform.final,
                    x: transform.final.x + 5,
                    y: transform.final.y - 20,
                }),
            },
        ];
    },
    easing: "ease-out",
    duration: 150,
};

/**
 * Component for viewing and sorting the command tree structure.
 * Integrates with dndkit for drag-and-drop functionality.
 */
export function CommandViewer({
    plugin,
    collapsible = true,
    indicator = false,
    indentationWidth = 20,
    removable = true,
}: CommandViewerProps) {
    const { t } = useTranslation();
    const commands = useCommands();
    const updateSettings = useUpdateSettings();

    // Convert SlashCommand array to dndkit-compatible tree structure
    const commandItems = useMemo(() => commandsToTreeItems(commands), [commands]);
    const [itemsState, setItemsState] = useState(() => ({
        commands,
        items: commandItems,
    }));

    let items = itemsState.items;

    if (itemsState.commands !== commands) {
        items = commandItems;
        setItemsState({ commands, items });
    }

    const setItems = useCallback(
        (value: CommandTreeItems | ((currentItems: CommandTreeItems) => CommandTreeItems)) => {
            setItemsState((current) => ({
                ...current,
                items: typeof value === "function" ? value(current.items) : value,
            }));
        },
        []
    );

    // The settings can be shown in a popout window, so use the document this viewer is in
    const [viewerEl, setViewerEl] = useState<HTMLDivElement | null>(null);
    const viewerBody = viewerEl?.ownerDocument.body;

    // Track active drag state
    const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
    const [overId, setOverId] = useState<UniqueIdentifier | null>(null);
    const [offsetLeft, setOffsetLeft] = useState(0);

    const visibleItems = useMemo(() => flattenTree(items), [items]);
    // A drag target cannot be a descendant of the item being moved.
    const sortableItems = useMemo(
        () => (activeId === null ? visibleItems : removeChildrenOf(visibleItems, [activeId])),
        [activeId, visibleItems]
    );

    // Calculate projection for drag operations
    const projected =
        activeId && overId
            ? getProjection(sortableItems, activeId, overId, offsetLeft, indentationWidth)
            : null;

    // Setup dnd sensors - only pointer sensor
    const sensors = useSensors(useSensor(PointerSensor));

    // Get sorted IDs for SortableContext
    const sortedIds = useMemo(() => sortableItems.map(({ id }) => id), [sortableItems]);

    // Get active item for drag overlay
    const activeItem = activeId ? sortableItems.find(({ id }) => id === activeId) : null;

    // Simplified accessibility announcements
    const announcements: Announcements = {
        onDragStart() {
            return `Started dragging item.`;
        },
        onDragOver({ over }) {
            return over ? `Moved over another item.` : `Dragging in progress.`;
        },
        onDragEnd({ over }) {
            return over ? `Finished dragging.` : `Dragging canceled.`;
        },
        onDragCancel() {
            return `Dragging canceled, item returned to original position.`;
        },
    };

    // Save changes to command store
    const saveChangesToStore = useCallback(
        async (newItems: CommandTreeItems) => {
            const newCommands = treeItemsToCommands(newItems);
            await updateSettings({ bindings: newCommands });
        },
        [updateSettings]
    );

    // Handle drag start
    function handleDragStart({ active }: DragStartEvent) {
        setActiveId(active.id);
        setOverId(active.id);

        viewerBody?.addClass("cmdr-dragging");
    }

    // Handle drag move (horizontal position for nesting)
    function handleDragMove({ delta }: DragMoveEvent) {
        setOffsetLeft(delta.x);
    }

    // Handle drag over
    function handleDragOver({ over }: DragOverEvent) {
        setOverId(over?.id ?? null);
    }

    // Handle drag end
    async function handleDragEnd({ active, over }: DragEndEvent) {
        resetState();

        if (projected && over) {
            const { depth, parentId } = projected;
            const overIndex = visibleItems.findIndex(({ id }) => id === over.id);
            const activeIndex = visibleItems.findIndex(({ id }) => id === active.id);
            const sortedItems = arrayMove(visibleItems, activeIndex, overIndex);
            sortedItems[overIndex] = { ...sortedItems[overIndex], depth, parentId };
            const newItems = buildTree(sortedItems);

            setItems(newItems);
            await saveChangesToStore(newItems);
        }
    }

    // Handle drag cancel
    function handleDragCancel() {
        resetState();
    }

    // Reset state after drag operations
    function resetState() {
        setOverId(null);
        setActiveId(null);
        setOffsetLeft(0);

        viewerBody?.removeClass("cmdr-dragging");
    }

    async function handleRemove(command: SlashCommand): Promise<void> {
        const action = command.isGroup ? "remove-group" : "remove";
        const choice = useSettingStore.getState().settings.confirmDeletion
            ? await ConfirmCommandModal.ask(plugin.app, action)
            : "confirm";
        if (choice === "cancel") return;

        // Another settings view may have edited the tree while confirmation was open.
        const currentItems = commandsToTreeItems(useSettingStore.getState().getCommands());
        const bindings = treeItemsToCommands(removeItem(currentItems, command.id));
        await updateSettings(
            choice === "never-ask" ? { bindings, confirmDeletion: false } : { bindings }
        );
    }

    // Handle item collapse
    function handleCollapse(id: UniqueIdentifier) {
        setItems((items) => setProperty(items, id, "collapsed", (value) => !value));
    }

    return (
        <div ref={setViewerEl} className="cmdr-command-viewer">
            {commands && commands.length > 0 ? (
                <div className="cmdr-commands-list" data-container-type="root">
                    <DndContext
                        accessibility={{ announcements }}
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        measuring={measuring}
                        onDragStart={handleDragStart}
                        onDragMove={handleDragMove}
                        onDragOver={handleDragOver}
                        onDragEnd={(event): void => {
                            void handleDragEnd(event).catch(reportSaveError);
                        }}
                        onDragCancel={handleDragCancel}
                    >
                        <SortableContext items={sortedIds} strategy={verticalListSortingStrategy}>
                            {sortableItems.map(({ id, command, children, collapsed, depth }) => (
                                <CommandViewerItem
                                    key={id}
                                    id={id}
                                    command={command}
                                    depth={id === activeId && projected ? projected.depth : depth}
                                    indentationWidth={indentationWidth}
                                    indicator={indicator}
                                    collapsed={Boolean(collapsed && children.length)}
                                    onCollapse={
                                        collapsible && children.length
                                            ? () => handleCollapse(id)
                                            : undefined
                                    }
                                    onRemove={
                                        removable
                                            ? (): void => {
                                                  void handleRemove(command).catch(reportSaveError);
                                              }
                                            : undefined
                                    }
                                    plugin={plugin}
                                />
                            ))}
                            {viewerBody &&
                                createPortal(
                                    <DragOverlay dropAnimation={dropAnimationConfig}>
                                        {activeId && activeItem ? (
                                            <CommandViewerItem
                                                id={activeId}
                                                command={activeItem.command}
                                                depth={activeItem.depth}
                                                clone
                                                childCount={getChildCount(items, activeId) + 1}
                                                indentationWidth={indentationWidth}
                                                plugin={plugin}
                                            />
                                        ) : null}
                                    </DragOverlay>,
                                    viewerBody
                                )}
                        </SortableContext>
                    </DndContext>
                </div>
            ) : (
                <div className="cmdr-commands-empty">
                    <h3>{t("bindings.no_command.detail")}</h3>
                    <span>{t("bindings.no_command.add_now")}</span>
                </div>
            )}
            <CommandViewerToolsBottom />
        </div>
    );
}
