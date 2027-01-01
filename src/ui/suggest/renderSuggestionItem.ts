import type { ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

/**
 * Render a suggestion into its list item before returning.
 *
 * The list is rebuilt on every keystroke. With React's default asynchronous render,
 * the empty items can be painted first, which shows as a flicker.
 */
export function renderSuggestionItem(el: HTMLElement, suggestion: ReactElement): void {
    const root = createRoot(el);
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the item must be filled before the next paint
    flushSync(() => root.render(suggestion));
}
