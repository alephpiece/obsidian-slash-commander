import { type Keymap, Scope } from "obsidian";
import { useEffect } from "react";

// Obsidian handles Escape before DOM listeners. Let the active editor or drag
// handle it first, then return keyboard control to the surrounding settings.
export function useEditingScope(keymap: Keymap, active: boolean): void {
    useEffect(() => {
        if (!active) return;
        const scope = new Scope();
        keymap.pushScope(scope);
        return () => keymap.popScope(scope);
    }, [keymap, active]);
}
