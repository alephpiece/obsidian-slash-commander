import type { Keymap } from "obsidian";
import { type KeyboardEvent, type ReactElement, useState } from "react";

import { useEditingScope } from "@/ui/useEditingScope";

interface Props {
    keymap: Keymap;
    value: string;
    handleChange: (name: string) => void;
    ariaLabel: string;
}

export default function ChangeableText({
    keymap,
    value,
    handleChange,
    ariaLabel,
}: Props): ReactElement {
    const [mode, setMode] = useState<"idle" | "editing" | "refocus">("idle");
    useEditingScope(keymap, mode === "editing");

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
        if (event.nativeEvent.isComposing) return;
        if (event.key !== "Enter" && event.key !== "Escape") return;

        event.preventDefault();
        event.stopPropagation();
        if (event.key === "Enter") {
            const name = event.currentTarget.value;
            if (!name.trim()) return;
            if (name !== value) handleChange(name);
        }
        setMode("refocus");
    };

    return (
        <div className="cmdr-editable">
            {mode === "editing" ? (
                <input
                    type="text"
                    defaultValue={value}
                    aria-label={ariaLabel}
                    autoFocus
                    onFocus={(event) => event.currentTarget.select()}
                    onKeyDown={handleKeyDown}
                    onBlur={() => setMode("idle")}
                />
            ) : (
                <button
                    type="button"
                    className="clickable-icon"
                    aria-label={ariaLabel}
                    autoFocus={mode === "refocus"}
                    onClick={() => setMode("editing")}
                >
                    {value}
                </button>
            )}
        </div>
    );
}
