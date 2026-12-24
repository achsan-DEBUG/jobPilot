import js from "@eslint/js";
import json from "@eslint/json";
import prettierConfig from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import typescript from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "node_modules/",
    ".next/",
    "generated/",
    "prisma/migrations/snapshots/**/*.d.ts",
    "data/",
    "extension/offers/offres.json",
    "package-lock.json",
    "next-env.d.ts",
    "**/*.generated.ts",
  ]),
  {
    files: ["**/*.{js,mjs,cjs}"],
    ...js.configs.recommended,
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["extension/**/*.js"],
    languageOptions: {
      globals: {
        ...globals.browser,
        GM_xmlhttpRequest: "readonly",
        GM_getValue: "readonly",
        GM_setValue: "readonly",
        GM_registerMenuCommand: "readonly",
      },
    },
  },
  {
    files: ["tsconfig*.json", ".vscode/*.json"],
    language: "json/jsonc",
    ...json.configs.recommended,
  },
  {
    files: ["**/*.json"],
    ignores: ["tsconfig*.json", ".vscode/*.json"],
    language: "json/json",
    ...json.configs.recommended,
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    extends: [
      js.configs.recommended,
      ...typescript.configs.recommended,
      ...typescript.configs.stylistic,
    ],
    rules: {
      "@typescript-eslint/naming-convention": [
        "warn",
        { selector: "import", format: ["camelCase", "PascalCase"] },
      ],
      "@typescript-eslint/no-deprecated": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "all",
          argsIgnorePattern: "^_",
          caughtErrors: "all",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
      "curly": "warn",
      "eqeqeq": "warn",
      "max-lines": ["warn", { max: 600, skipBlankLines: true, skipComments: true }],
      "no-throw-literal": "warn",
      "semi": "warn",
    },
  },
  prettierConfig,
]);
