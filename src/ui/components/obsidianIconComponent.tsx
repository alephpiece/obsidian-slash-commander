import { setIcon } from "obsidian";
import { type HTMLAttributes, useCallback } from "react";

interface ObsidianIconProps extends HTMLAttributes<HTMLElement> {
    icon: string;
    size?: string;
}

export default function ObsidianIcon({ icon, size, ...props }: ObsidianIconProps) {
    const renderIcon = useCallback(
        (el: HTMLElement | null) => {
            if (!el) return;
            setIcon(el, icon);
            if (size) el.style.setProperty("--icon-size", size);
        },
        [icon, size]
    );

    return props.onClick ? (
        <button type="button" ref={renderIcon} {...props} />
    ) : (
        <span ref={renderIcon} {...props} />
    );
}
