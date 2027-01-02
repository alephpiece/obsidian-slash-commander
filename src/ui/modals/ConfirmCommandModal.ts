import { t } from "i18next";
import { App, Modal } from "obsidian";

type Action = "remove" | "remove-group" | "restore";
type Choice = "cancel" | "confirm" | "never-ask";

export default class ConfirmCommandModal extends Modal {
    private choice: Choice = "cancel";

    private constructor(
        app: App,
        private action: Action,
        private resolve: (choice: Choice) => void
    ) {
        super(app);
    }

    public static ask(app: App, action: Action): Promise<Choice> {
        return new Promise((resolve) => {
            new ConfirmCommandModal(app, action, resolve).open();
        });
    }

    public onOpen(): void {
        this.containerEl.addClass("cmdr-confirm-modal");
        const detail = this.contentEl.createEl("p");
        const buttons = this.contentEl.createDiv("modal-button-container");
        const addButton = (text: string, choice: Choice, cls?: string): void => {
            const button = buttons.createEl("button", { text, cls });
            button.addEventListener("click", () => {
                this.choice = choice;
                this.close();
            });
        };

        // Obsidian focuses the first button when the modal opens.
        addButton(t("common.cancel"), "cancel");
        if (this.action === "restore") {
            this.titleEl.setText(t("modals.viewer.restore_default.title"));
            detail.setText(t("modals.viewer.restore_default.detail"));
            addButton(t("bindings.restore_default"), "confirm", "mod-warning");
        } else {
            this.titleEl.setText(t("modals.remove_command.title"));
            detail.setText(
                this.action === "remove-group"
                    ? t("modals.remove_command.detail_group")
                    : t("modals.remove_command.detail")
            );
            addButton(t("modals.remove_command.never_ask"), "never-ask", "mod-destructive");
            addButton(t("common.remove"), "confirm", "mod-warning");
        }
    }

    public onClose(): void {
        this.contentEl.empty();
        this.resolve(this.choice);
    }
}
