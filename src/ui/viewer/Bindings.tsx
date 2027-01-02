import { getScrollableAncestors } from "@dnd-kit/core";
import { type ReactElement, useState } from "react";
import { useTranslation } from "react-i18next";

import type SlashCommanderPlugin from "@/main";
import ObsidianIcon from "@/ui/components/obsidianIconComponent";

import { CommandViewer } from "./CommandViewer";
import { CommandViewerToolsBar } from "./CommandViewerTools";

// Sticky positioning starts inside the scroll pane's padding, which varies by host and theme.
function alignHeader(header: HTMLDivElement | null): void {
    if (!header) return;
    const [pane] = getScrollableAncestors(header, 1);
    if (!pane) return;
    header.setCssProps({ "--cmdr-pane-padding": pane.getCssPropertyValue("padding-top") });
}

export function Bindings({ plugin }: { plugin: SlashCommanderPlugin }): ReactElement {
    const { t } = useTranslation();
    const [open, setOpen] = useState(true);

    return (
        <>
            <div ref={alignHeader} className="cmdr-bindings-header">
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
            <div className="setting-items cmdr-bindings-content" hidden={!open}>
                <CommandViewer plugin={plugin} />
            </div>
        </>
    );
}
