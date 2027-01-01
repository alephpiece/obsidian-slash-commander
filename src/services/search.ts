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

/** Keep the user's command order within each kind of match. */
export function matchCommands(commands: SlashCommand[], query: string): FuzzyMatch<SlashCommand>[] {
    if (!query) {
        return commands.map((item) => ({ item, match: { score: 0, matches: [] } }));
    }

    const search = prepareFuzzySearch(query);
    const term = query.toLowerCase();
    const exact: FuzzyMatch<SlashCommand>[] = [];
    const prefixes: FuzzyMatch<SlashCommand>[] = [];
    const other: FuzzyMatch<SlashCommand>[] = [];

    for (const item of commands) {
        if (item.isGroup) continue;
        const match = search(item.name);
        if (!match) continue;

        const name = item.name.toLowerCase();
        if (name === term) exact.push({ item, match });
        else if (name.startsWith(term)) prefixes.push({ item, match });
        else other.push({ item, match });
    }

    return exact.concat(prefixes, other);
}
