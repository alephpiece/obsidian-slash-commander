// @ts-check

import eslint from "@eslint/js";
import eslintReact from "@eslint-react/eslint-plugin";
import eslintConfigPrettier from "eslint-config-prettier/flat";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import unusedImports from "eslint-plugin-unused-imports";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
    eslint.configs.recommended,
    tseslint.configs.recommended,
    eslintReact.configs["recommended-typescript"],
    reactHooks.configs.flat.recommended,
    {
        plugins: {
            "simple-import-sort": simpleImportSort,
            "unused-imports": unusedImports,
        },
        rules: {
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
        ignores: ["dist/", "node_modules/", ".yarn/", "scripts/"],
    },
    {
        // Type-aware rules that Obsidian's community directory also checks on each release
        files: ["src/**/*.{ts,tsx}"],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            "@typescript-eslint/no-floating-promises": "error",
            "@typescript-eslint/no-misused-promises": "error",
            "@typescript-eslint/no-redundant-type-constituents": "error",
            "@typescript-eslint/no-unnecessary-type-assertion": "error",
            "@typescript-eslint/prefer-promise-reject-errors": "error",
        },
    },
    {
        files: ["src/**/__tests__/**", "src/test/**"],
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
        },
    },
    eslintConfigPrettier
);
