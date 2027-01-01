import { type FuzzyMatch, prepareFuzzySearch } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";

export type SlashCommandMatch = RegExpMatchArray & {
    indices: {
        groups: {
            commandQuery: [number, number];
            fullQuery: [number, number];
        };
    };
    groups: {
        commandQuery: string;
        fullQuery: string;
    };
};

/**
 * Build a regex pattern for slash command triggers
 */
export function buildQueryPattern(
    mainTrigger: string,
    extraTriggers: string[],
    useExtraTriggers: boolean
): RegExp {
    const enabled = useExtraTriggers ? [mainTrigger, ...extraTriggers] : [mainTrigger];
    const triggers = enabled.filter((trigger) => trigger.length > 0);
    // An empty alternative matches every word. With no triggers, match nothing.
    if (triggers.length === 0) return /(?!)/;

    const escapedTriggers = triggers.map((trigger) =>
        trigger.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );
    return new RegExp(`^(?<fullQuery>(?:${escapedTriggers.join("|")})(?<commandQuery>.*))`, "d");
}

/** Keep the configured order when browsing and for equal Obsidian scores. */
export function matchCommands(commands: SlashCommand[], query: string): FuzzyMatch<SlashCommand>[] {
    if (!query) {
        return commands.map((item) => ({ item, match: { score: 0, matches: [] } }));
    }

    const search = prepareFuzzySearch(query);
    const results: FuzzyMatch<SlashCommand>[] = [];

    for (const item of commands) {
        if (item.isGroup) continue;
        const match = search(item.name);
        if (match) results.push({ item, match });
    }

    return results.sort((a, b) => b.match.score - a.match.score);
}
