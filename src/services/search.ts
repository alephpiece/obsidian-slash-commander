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
