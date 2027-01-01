import { type ChangeEvent, type ReactElement, useRef } from "react";
import { useTranslation } from "react-i18next";

import { useSettingStore, useUpdateSettings } from "@/data/stores/useSettingStore";
import { reportSaveError } from "@/ui/reportSaveError";

import ObsidianIcon from "./obsidianIconComponent";

export default function TriggerViewer(): ReactElement {
    const { t } = useTranslation();
    const triggers = useSettingStore((state) => state.settings.extraTriggers);
    const updateSettings = useUpdateSettings();
    const addedIndex = useRef<number | null>(null);

    const saveTriggers = (extraTriggers: string[]): void => {
        void updateSettings({ extraTriggers }).catch(reportSaveError);
    };

    return (
        <div className="setting-item cmdr-trigger-setting">
            <div className="setting-item-info">
                <div className="setting-item-name">{t("triggers.extra.title")}</div>
                <div className="setting-item-description">{t("triggers.extra.detail")}</div>
            </div>
            <button
                type="button"
                className="cmdr-trigger-add"
                aria-label={t("common.add")}
                onClick={() => {
                    addedIndex.current = triggers.length;
                    saveTriggers([...triggers, ""]);
                }}
            >
                {t("common.add")}
            </button>
            <div className="setting-item-control cmdr-triggers">
                {triggers.map((trigger, index) => (
                    <div key={`trigger-${index}`} className="cmdr-trigger-pill">
                        <input
                            ref={(input) => {
                                if (input && addedIndex.current === index) {
                                    addedIndex.current = null;
                                    input.focus();
                                }
                            }}
                            aria-label={`${t("triggers.extra.title")} ${index + 1}`}
                            value={trigger}
                            style={{ width: `${Math.max(trigger.length + 2, 8)}ch` }}
                            onChange={(e: ChangeEvent<HTMLInputElement>): void => {
                                const next = [...triggers];
                                next[index] = e.currentTarget.value;
                                saveTriggers(next);
                            }}
                        />
                        <button
                            type="button"
                            className="cmdr-trigger-delete clickable-icon"
                            aria-label={t("common.delete")}
                            onClick={() => saveTriggers(triggers.filter((_, i) => i !== index))}
                        >
                            <ObsidianIcon
                                className="cmdr-icon"
                                icon="lucide-x"
                                size="var(--icon-xs)"
                            />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
