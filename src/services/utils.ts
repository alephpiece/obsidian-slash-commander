import { t } from "i18next";

import { SlashCommand } from "@/data/models/SlashCommand";
import { useSettingStore } from "@/data/stores/useSettingStore";
import SlashCommanderPlugin from "@/main";

/**
 * Check if the trigger is in conflict with the built-in slash commands
 */
export function isTriggerInConflicts(plugin: SlashCommanderPlugin): boolean {
    const settings = useSettingStore.getState().settings;
    const { mainTrigger, extraTriggers, useExtraTriggers } = settings;

    return (
        plugin.app.internalPlugins?.plugins?.["slash-command"]?.enabled === true &&
        (mainTrigger == "/" || (useExtraTriggers && extraTriggers.includes("/")))
    );
}

/**
 * Check if the command can be triggered anywhere
 */
export function isTriggeredAnywhere(pair: SlashCommand): boolean {
    return typeof pair.triggerMode === "undefined" || pair.triggerMode === "anywhere";
}

const deviceModes = ["any", "desktop", "mobile"];

export function getDeviceModes(appId: string): string[] {
    return [...deviceModes, appId];
}

export function getDeviceModeInfo(
    mode = "any",
    appId?: string
): {
    deviceModeIcon: string;
    deviceModeName: string;
} {
    const icons: { [iconName: string]: string } = {
        mobile: "smartphone",
        desktop: "monitor",
        any: "cmdr-all-devices",
    };
    const deviceModeIcon = icons[mode] ?? "airplay";
    const deviceModeName = deviceModes.includes(mode)
        ? t(`bindings.device_mode.${mode}`)
        : t(mode === appId ? "bindings.device_mode.this" : "bindings.device_mode.other");

    return { deviceModeIcon, deviceModeName };
}

/**
 * Gets trigger mode information including icon and translated name
 */
export function getTriggerModeInfo(mode = "anywhere"): {
    triggerModeIcon: string;
    triggerModeName: string;
} {
    const icons: { [iconName: string]: string } = {
        newline: "cmdr-triggered-newline",
        inline: "cmdr-triggered-inline",
        anywhere: "regex",
    };
    const triggerModeIcon = icons[mode] ?? "regex";
    const triggerModeName = t(`bindings.trigger_mode.${mode}`);

    return { triggerModeIcon, triggerModeName };
}
