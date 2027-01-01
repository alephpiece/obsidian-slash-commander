import { type ReactElement, useState } from "react";
import { useTranslation } from "react-i18next";

import type SlashCommanderPlugin from "@/main";
import ObsidianIcon from "@/ui/components/obsidianIconComponent";

import { CommandViewer } from "./CommandViewer";
import { CommandViewerToolsBar } from "./CommandViewerTools";

export function Bindings({ plugin }: { plugin: SlashCommanderPlugin }): ReactElement {
    const { t } = useTranslation();
    const [open, setOpen] = useState(true);

    return (
        <>
            <div className="cmdr-bindings-header">
                <h2>
                    <button
                        type="button"
                        className="clickable-icon"
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                    >
                        {t("bindings.title")}
                        <ObsidianIcon icon={open ? "chevron-down" : "chevron-right"} aria-hidden />
                    </button>
                </h2>
                <CommandViewerToolsBar />
            </div>
            <div className="cmdr-bindings-content" hidden={!open}>
                <CommandViewer plugin={plugin} />
            </div>
        </>
    );
}
