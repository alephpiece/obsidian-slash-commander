import { type Editor, Platform, setIcon, type SuggestModal } from "obsidian";

// Obsidian's public editor API doesn't expose cursor geometry.
type Anchor = Pick<DOMRect, "top" | "left" | "bottom">;
type PositionedEditor = Editor & {
    cm?: { coordsAtPos?(offset: number): Anchor | null };
    coordsAtPos?(offset: number): Anchor | null;
    cursorCoords?(start: boolean, mode: "window"): Anchor | null;
};

function cursorRect(editor: PositionedEditor): Anchor | null {
    try {
        const offset = editor.posToOffset(editor.getCursor("head"));
        return (
            editor.cm?.coordsAtPos?.(offset) ??
            editor.coordsAtPos?.(offset) ??
            editor.cursorCoords?.(false, "window") ??
            null
        );
    } catch {
        // An editor without a measurable cursor can still use the native prompt.
        return null;
    }
}

function selectionRange(editor: Editor): Range | undefined {
    // When coming from the command palette, CodeMirror may have focus but
    // not yet have restored the DOM selection. Sync before measuring it.
    editor.focus();
    const selection = activeDocument.getSelection();
    if (!editor.hasFocus() || selection?.rangeCount !== 1 || selection.isCollapsed) return;
    return selection.getRangeAt(0).cloneRange();
}

/** Place once, before opening. Keep the native prompt if there is no single visible target. */
export function positionMenu(
    { containerEl, modalEl, inputEl }: SuggestModal<unknown>,
    editor: Editor
): (() => void) | undefined {
    const bar = inputEl.parentElement;
    if (Platform.isMobile || bar?.parentElement !== modalEl || editor.listSelections().length !== 1)
        return;

    const selected = editor.somethingSelected();
    const range = selected ? selectionRange(editor) : undefined;
    const rect = selected ? range?.getBoundingClientRect() : cursorRect(editor);
    if (!rect || ![rect.left, rect.top, rect.bottom].every(Number.isFinite)) return;
    const { innerHeight, innerWidth } = activeWindow;
    if (
        rect.bottom <= rect.top ||
        rect.bottom <= 0 ||
        rect.top >= innerHeight ||
        rect.left >= innerWidth
    )
        return;

    const above = rect.top;
    const below = innerHeight - rect.bottom;
    // Allow room for the input and a few rows. Prefer the usual top-down
    // reading order whenever a full list fits below the selection.
    if (Math.max(above, below) < 160) return;
    const openAbove = below < 350 && above > below;
    containerEl.addClass("cmdr-anchored");
    if (openAbove) modalEl.addClass("cmdr-above");
    modalEl.setCssProps({
        "--cmdr-anchor-x": `${rect.left}px`,
        "--cmdr-anchor-y": `${openAbove ? innerHeight - rect.top : rect.bottom}px`,
    });

    bar.addClass("cmdr-query-bar");
    setIcon(bar.createSpan({ cls: "cmdr-query-icon", attr: { "aria-hidden": "true" } }), "search");

    // The editor stops painting its selection while the search field has focus.
    const win = activeDocument.defaultView;
    if (range && win?.Highlight && win.CSS.highlights) {
        win.CSS.highlights.set("cmdr-target", new win.Highlight(range));
        return () => win.CSS.highlights.delete("cmdr-target");
    }
}
