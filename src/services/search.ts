import { type FuzzyMatch, prepareFuzzySearch, type SearchMatches } from "obsidian";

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

export type WordMatcher = (name: string) => SearchMatches | null;

/** Highlight the same distinct words that allowed the inline search to continue. */
export function matchWordPrefixes(query: string): WordMatcher {
    const terms = query.split(" ");
    return (name) => {
        const matches: SearchMatches = [];
        for (const word of name.matchAll(/\S+/g)) {
            const term = terms[matches.length];
            if (!word[0].toLowerCase().startsWith(term.toLowerCase())) continue;
            matches.push([word.index, word.index + term.length]);
            if (matches.length === terms.length) return matches;
        }
        return null;
    };
}

/** Keep the configured order when browsing and for equal Obsidian scores. */
export function matchCommands(
    commands: SlashCommand[],
    query: string,
    matchWords?: WordMatcher
): FuzzyMatch<SlashCommand>[] {
    if (!query) {
        return commands.map((item) => ({ item, match: { score: 0, matches: [] } }));
    }

    const search = prepareFuzzySearch(query);
    const results: FuzzyMatch<SlashCommand>[] = [];

    for (const item of commands) {
        if (item.isGroup) continue;
        const matches = matchWords?.(item.name);
        if (matches === null) continue;
        const match = search(item.name);
        if (match) results.push({ item, match: matches ? { ...match, matches } : match });
    }

    return results.sort((a, b) => b.match.score - a.match.score);
}
