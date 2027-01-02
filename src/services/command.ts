import { minimatch } from "minimatch";
import { Command } from "obsidian";

import { DEFAULT_SETTINGS } from "@/data/constants/defaultSettings";
import { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import SlashCommanderPlugin from "@/main";

export interface CommandVisibilityContext {
    /**
     * Vault-relative file path for the editor context where suggestions are shown.
     */
    filePath?: string | null;

    /**
     * Whether the trigger starts at the beginning of the current editor line.
     * Undefined means trigger mode should not be considered.
     */
    onNewLine?: boolean;

    /** Only check the live editor when there is no trigger text in the note. */
    checkAvailability?: boolean;
}

// Match Obsidian vault paths after normalizing separators to forward slashes.
// Negation and comments are disabled because include/exclude lists model those
// concerns explicitly.
const PATH_PATTERN_OPTIONS = {
    dot: true,
    nocomment: true,
    nonegate: true,
    windowsPathsNoEscape: true,
} as const;

function normalizePathPattern(pattern: string): string {
    return pattern.trim().replace(/\\/g, "/").replace(/^\/+/, "");
}

function normalizeFilePath(filePath?: string | null): string | null {
    if (!filePath) return null;
    const normalized = filePath.replace(/\\/g, "/").replace(/^\/+/, "");
    return normalized || null;
}

function getPathPatterns(scmd: SlashCommand): { include: string[]; exclude: string[] } {
    const pathPatterns = scmd.visibility?.pathPatterns;
    return {
        include: (pathPatterns?.include ?? []).map(normalizePathPattern).filter(Boolean),
        exclude: (pathPatterns?.exclude ?? []).map(normalizePathPattern).filter(Boolean),
    };
}

function matchesAnyPathPattern(filePath: string, patterns: string[]): boolean {
    return patterns.some((pattern) => minimatch(filePath, pattern, PATH_PATTERN_OPTIONS));
}

/**
 * Check if a command has path-based visibility rules.
 */
export function hasPathVisibilityRules(scmd: SlashCommand): boolean {
    const { include, exclude } = getPathPatterns(scmd);
    return include.length > 0 || exclude.length > 0;
}

/**
 * Get default SlashCommands
 */
export function getDefaultCommands(): SlashCommand[] {
    return DEFAULT_SETTINGS.bindings.map((cmd) => {
        const newCmd = { ...cmd };
        newCmd.children = [];
        newCmd.parentId = undefined;
        return newCmd;
    });
}

/**
 * Get Obsidian command by SlashCommand action
 */
export function getObsidianCommand(
    plugin: SlashCommanderPlugin,
    scmd: SlashCommand
): Command | null {
    return plugin.app.commands.commands[scmd.action ?? ""] ?? null;
}

/** Ask Obsidian about a registered command without running it. */
export function canExecuteCommand(plugin: SlashCommanderPlugin, command: Command): boolean {
    try {
        // The host wraps editor callbacks at registration. Older hosts may
        // lack this undocumented check, in which case keep registered actions.
        return plugin.app.commands.canExecute?.(command) !== false;
    } catch {
        // One plugin's broken check must not prevent opening the rest of the menu.
        return false;
    }
}

/**
 * Check if a command is visible for the active file path.
 *
 * Commands with path rules require a file path. Exclude patterns take precedence
 * over include patterns.
 */
export function isCommandPathVisible(
    scmd: SlashCommand,
    context: CommandVisibilityContext = {}
): boolean {
    const { include, exclude } = getPathPatterns(scmd);
    const hasPathRules = include.length > 0 || exclude.length > 0;

    if (!hasPathRules) return true;

    const filePath = normalizeFilePath(context.filePath);
    if (!filePath) return false;

    if (matchesAnyPathPattern(filePath, exclude)) return false;
    if (include.length > 0 && !matchesAnyPathPattern(filePath, include)) return false;

    return true;
}

/**
 * Check if a command is visible for the current trigger position.
 *
 * When the caller does not provide trigger context, the command remains visible.
 */
export function isCommandTriggerVisible(
    scmd: SlashCommand,
    context: CommandVisibilityContext = {}
): boolean {
    if (context.onNewLine === undefined) return true;

    return (
        (context.onNewLine && scmd.triggerMode != "inline") ||
        (!context.onNewLine && scmd.triggerMode != "newline")
    );
}

/**
 * Check if a command is active on the current device and visible in the current context.
 */
export function isCommandVisible(
    plugin: SlashCommanderPlugin,
    scmd: SlashCommand,
    context: CommandVisibilityContext = {}
): boolean {
    return (
        isCommandActive(plugin, scmd) &&
        isCommandPathVisible(scmd, context) &&
        isCommandTriggerVisible(scmd, context)
    );
}

/**
 * Check if a command is active on the current device
 */
export function isCommandActive(plugin: SlashCommanderPlugin, scmd: SlashCommand): boolean {
    const { isMobile, appId } = plugin.app;
    return (
        scmd.mode === undefined ||
        scmd.mode === "any" ||
        scmd.mode === appId ||
        (scmd.mode === "mobile" && isMobile) ||
        (scmd.mode === "desktop" && !isMobile)
    );
}

/**
 * Check if a device mode is valid
 */
export function isDeviceValid(plugin: SlashCommanderPlugin, mode = "any"): boolean {
    return !!mode.match(/desktop|mobile|any/) || mode === plugin.app.appId;
}

/**
 * Get the source name of a SlashCommand
 */
export function getCommandSourceName(plugin: SlashCommanderPlugin, cmd: Command): string {
    const owningPluginID = cmd.id.split(":").first();
    const owningPlugin = plugin.app.plugins.manifests[owningPluginID!];
    return owningPlugin ? owningPlugin.name : "Obsidian";
}

/**
 * A SlashCommand without parent is a root command
 */
export function isRootCommand(scmd: SlashCommand): boolean {
    return typeof scmd.parentId === "undefined";
}

/**
 * Check if a SlashCommand is a group
 */
export function isCommandGroup(scmd: SlashCommand): boolean {
    return scmd.isGroup === true;
}

/**
 * Check if a command name is unique among the currently visible command suggestions.
 */
export function isCommandNameUniqueInItems(scmd: SlashCommand, items: SlashCommand[]): boolean {
    return items.filter((item) => !isCommandGroup(item) && item.name === scmd.name).length === 1;
}

/**
 * Generate a unique ID that doesn't conflict with existing SlashCommands
 */
export function generateUniqueId(prefix = ""): string {
    const settingStore = useSettingStore.getState();

    let id: string;
    do {
        id = prefix + crypto.randomUUID();
    } while (!settingStore.isIdUnique(id));

    return id;
}

/**
 * Returns a flattened array of all SlashCommands
 * For group commands, their children will be placed right after them
 */
export function getFlattenedCommands(commands: SlashCommand[]): SlashCommand[] {
    const result: SlashCommand[] = [];

    // Recursive function to flatten the command structure
    const flattenCommands = (cmds: SlashCommand[]) => {
        for (const cmd of cmds) {
            // Add the current command
            result.push(cmd);

            // If it's a group with children, add children immediately after
            if (cmd.isGroup && cmd.children && cmd.children.length > 0) {
                flattenCommands(cmd.children);
            }
        }
    };

    flattenCommands(commands);
    return result;
}

/**
 * Keep the visible command tree so browsing and searching use the same rules.
 * Only expose a group when at least one of its children is available.
 */
export function getVisibleCommands(
    plugin: SlashCommanderPlugin,
    commands: SlashCommand[],
    context: CommandVisibilityContext = {}
): SlashCommand[] {
    if (!plugin) return [];

    // An action may appear under several names or groups. Check it once per opening.
    const availability = context.checkAvailability ? new Map<Command, boolean>() : undefined;
    const collectVisibleCommands = (cmds: SlashCommand[]): SlashCommand[] => {
        const result: SlashCommand[] = [];

        for (const cmd of cmds) {
            if (!isCommandVisible(plugin, cmd, context)) {
                continue;
            }

            if (isCommandGroup(cmd)) {
                const visibleChildren = collectVisibleCommands(cmd.children ?? []);

                if (visibleChildren.length > 0) {
                    result.push({ ...cmd, children: visibleChildren });
                }

                continue;
            }

            const action = getObsidianCommand(plugin, cmd);
            if (!action) continue;
            if (availability) {
                const enabled = availability.get(action) ?? canExecuteCommand(plugin, action);
                availability.set(action, enabled);
                if (!enabled) continue;
            }
            result.push(cmd);
        }

        return result;
    };

    return collectVisibleCommands(commands);
}

/**
 * Validate SlashCommand structure and check for duplicate IDs
 */
export function validateCommandStructure(commands: SlashCommand[]): void {
    // Check for duplicate IDs at root level
    const rootIds = new Set<string>();
    for (const cmd of commands) {
        if (rootIds.has(cmd.id)) {
            throw new Error(`Duplicate root command ID: ${cmd.id}`);
        }
        rootIds.add(cmd.id);

        // Check for duplicate IDs in each parent's children
        if (cmd.children && cmd.children.length > 0) {
            const childIds = new Set<string>();
            for (const child of cmd.children) {
                if (childIds.has(child.id)) {
                    throw new Error(`Duplicate child command ID: ${child.id} in parent ${cmd.id}`);
                }
                childIds.add(child.id);
            }
        }
    }
}

/**
 * Check if a SlashCommand ID is unique across the entire command structure
 */
export function isIdUnique(id: string, commands: SlashCommand[]): boolean {
    return commands.every(
        (cmd) => cmd.id !== id && (!cmd.children || isIdUnique(id, cmd.children))
    );
}

/**
 * Find a SlashCommand by ID with optional parent context
 */
export function findCommand(
    commands: SlashCommand[],
    id: string,
    parentId?: string
): SlashCommand | undefined {
    if (parentId) {
        // Find within a specific parent
        const parent = commands.find((cmd) => cmd.id === parentId);
        return parent?.children?.find((child) => child.id === id);
    } else {
        // Find at root level
        return commands.find((cmd) => cmd.id === id);
    }
}
