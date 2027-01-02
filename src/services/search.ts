import { type FuzzyMatch, prepareFuzzySearch } from "obsidian";

import type { SlashCommand } from "@/data/models/SlashCommand";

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

/** Start a fresh inline query at a word boundary, never at an earlier slash. */
export function findInlineTrigger(before: string, pattern: RegExp): number | null {
    const wordStart = before.lastIndexOf(" ") + 1;
    let start: number | null = null;
    for (let i = wordStart; i < before.length; i++) {
        if (i !== wordStart && !/[\s，。！？：；]/.test(before[i - 1])) continue;
        const query = pattern.exec(before.slice(i))?.groups?.commandQuery;
        if (query === undefined) continue;
        start = i;
        // Look for a later trigger only inside the query. Punctuation in a
        // configured trigger such as "！！" must not split the trigger itself.
        i = before.length - query.length;
    }
    return start;
}

/** Require a real word for each term before extending a search into the note. */
export function matchWordPrefixes(query: string): (name: string) => boolean {
    const terms = query.toLowerCase().split(" ");
    return (name) => {
        let index = 0;
        for (const word of name.toLowerCase().trim().split(/\s+/)) {
            if (word.startsWith(terms[index])) index++;
            if (index === terms.length) return true;
        }
        return false;
    };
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
