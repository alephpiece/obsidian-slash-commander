import { type Editor, setIcon } from "obsidian";

import type { StandalonePalette } from "./standalonePalette";

export type MenuLayout = "compact" | "search" | "palette";

// Cursor geometry is optional and not part of Obsidian's public Editor API.
type Anchor = Pick<DOMRect, "top" | "left" | "bottom">;
type PositionedEditor = Editor & {
    cm?: { coordsAtPos?(offset: number): Anchor | null };
    coordsAtPos?(offset: number): Anchor | null;
    cursorCoords?(start: boolean, mode: "window"): Anchor | null;
};

function getAnchor(editor: PositionedEditor): Anchor | null {
    const offset = editor.posToOffset(editor.getCursor("head"));
    return (
        editor.cm?.coordsAtPos?.(offset) ??
        editor.coordsAtPos?.(offset) ??
        editor.cursorCoords?.(false, "window") ??
        null
    );
}

/** When Obsidian moves focus, it stops painting the selection in the note. */
export function markSelection(editor: Editor) {
    if (!editor.somethingSelected()) return;
    // Coming from the command palette, CodeMirror can have focus before it
    // has restored its DOM range. Sync it before measuring the selection.
    editor.focus();
    const selection = activeDocument.getSelection();
    if (!editor.hasFocus() || !selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0).cloneRange();
    const win = activeDocument.defaultView;
    const highlights = win?.Highlight && win.CSS.highlights;
    if (highlights) highlights.set("cmdr-target", new win.Highlight(range));
    return { range, clear: () => highlights?.delete("cmdr-target") };
}

/** Keep the same side while filtering. Avoid moving the note to make room. */
export function positionMenu(
    palette: StandalonePalette,
    editor: Editor,
    layout: MenuLayout,
    selection?: Range
): void {
    if (layout === "palette" || (!selection && editor.somethingSelected())) return;
    const rect = selection?.getBoundingClientRect() ?? getAnchor(editor);
    const { containerEl, modalEl, inputEl } = palette;
    const bar = inputEl.parentElement;
    if (!bar || !rect || rect.bottom <= rect.top) return;
    if (rect.bottom < 0 || rect.top > activeWindow.innerHeight) return;
    const above = Math.max(0, rect.top);
    const below = Math.max(0, activeWindow.innerHeight - rect.bottom);
    if (Math.max(above, below) < 144) return;

    const openAbove = above >= 320 || above > below;
    containerEl.addClass("cmdr-anchored");
    modalEl.addClass(`cmdr-layout-${layout}`);
    modalEl.toggleClass("cmdr-above", openAbove);
    modalEl.setCssProps({
        "--cmdr-anchor-x": `${rect.left}px`,
        "--cmdr-anchor-y": `${openAbove ? activeWindow.innerHeight - rect.top : rect.bottom}px`,
    });

    bar.addClass("cmdr-query-bar");
    const icon = bar.createSpan({ cls: "cmdr-query-icon" });
    setIcon(icon, "search");
    if (layout === "compact") {
        // A keeps keyboard focus on the native input but only echoes a nonempty query.
        const echo = bar.createSpan({ cls: "cmdr-query-echo", attr: { "aria-hidden": "true" } });
        inputEl.addEventListener("input", () => {
            echo.setText(inputEl.value);
            echo.scrollLeft = echo.scrollWidth;
        });
    }
}
