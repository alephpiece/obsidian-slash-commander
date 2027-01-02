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
