import { readdirSync, rmSync } from "node:fs";

// Remove the build output from the repository root
for (const file of readdirSync(".")) {
    if (file === "main.js" || file === "styles.css" || file.endsWith(".map")) {
        rmSync(file);
    }
}
