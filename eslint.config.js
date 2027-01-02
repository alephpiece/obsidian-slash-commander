// @ts-check

import eslintReact from "@eslint-react/eslint-plugin";
import eslintConfigPrettier from "eslint-config-prettier/flat";
import obsidianmd from "eslint-plugin-obsidianmd";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import unusedImports from "eslint-plugin-unused-imports";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
    globalIgnores(["main.js", "dist/", "coverage/", "scripts/", "*.config.*"]),
    ...obsidianmd.configs.recommended,
    {
        files: ["manifest.json"],
        rules: {
            "obsidianmd/validate-manifest": "error",
        },
    },
    {
        files: ["src/**/*.{ts,tsx}"],
        extends: [
            eslintReact.configs["recommended-typescript"],
            reactHooks.configs.flat.recommended,
        ],
        plugins: {
            "simple-import-sort": simpleImportSort,
            "unused-imports": unusedImports,
        },
        rules: {
            "prefer-const": "error",
            "@typescript-eslint/ban-ts-comment": "error",
            "@typescript-eslint/no-explicit-any": "error",
            "@typescript-eslint/no-require-imports": "error",
            "@typescript-eslint/no-unused-expressions": "error",
            "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
            "simple-import-sort/imports": "error",
            "simple-import-sort/exports": "error",
            "unused-imports/no-unused-imports": "error",
            "@eslint-react/naming-convention-ref-name": "off",
            "@eslint-react/no-array-index-key": "off",
            "@eslint-react/no-unnecessary-use-prefix": "off",
            "@eslint-react/use-state": "off",
        },
        settings: {
            react: {
                version: "detect",
            },
        },
    },
    {
        // Partial Obsidian mocks only need the shared type-aware checks below.
        files: ["src/**/__tests__/**", "src/test/**", "src/**/*.{test,spec}.{ts,tsx}"],
        extends: [tseslint.configs.disableTypeChecked],
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
        },
    },
    {
        files: ["src/**/*.{ts,tsx}"],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            "@typescript-eslint/no-floating-promises": "error",
            "@typescript-eslint/no-redundant-type-constituents": "error",
            "@typescript-eslint/no-unnecessary-type-assertion": "error",
            "@typescript-eslint/prefer-promise-reject-errors": "error",
        },
    },
    eslintConfigPrettier
);
