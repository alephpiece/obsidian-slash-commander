import type { Editor } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";

export interface CommanderSettings {
    version: number;
    confirmDeletion: boolean;
    showDescriptions: boolean;
    showSourcesForDuplicates: boolean;
    debug: boolean;
    mainTrigger: string;
    extraTriggers: string[];
    useExtraTriggers: boolean;
    triggerOnlyOnNewLine: boolean;
    queryPattern: RegExp;
    bindings: SlashCommand[];
}

export interface MenuSuggestion {
    pair: SlashCommand;
    element: HTMLDivElement;
}

export type EnhancedEditor = Editor & {
    cursorCoords?(start: boolean, mode: "window"): Coords;
    coordsAtPos?(offset: number): Coords;
    cm?: { coordsAtPos?(offset: number): Coords | null };
};

export interface Coords {
    top: number;
    left: number;
    right: number;
    bottom: number;
}
