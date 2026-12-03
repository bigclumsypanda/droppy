// @ts-check
import js from "@eslint/js";
import importX from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

// Feature slices that may not import each other's internals.
const FEATURES = ["Chat", "Projects", "Settings", "Workspace"];

const VIEW_PURPOSES = ["Components", "Containers", "Pages", "Hooks", "Models"];

// Subfolders of a purpose that every feature may import.
const VIEW_CROSS_CUTTING = {
  Components: ["./Ui", "./Vendor"],
  Containers: ["./App"],
  Hooks: ["./App"],
  Models: ["./App"],
  Pages: [],
};

export default tseslint.config(
  {
    ignores: [
      "dist",
      "node_modules",
      "src-tauri/target",
      "src-tauri/gen",
      "voice-engines/omni-voice/.venv",
      // Local agent worktrees are separate checkouts with their own lint run.
      ".claude/worktrees/**",
      // Local, uncommitted output and one-off benches (`.gitignore`).
      "artifacts/**",
      "src/Views/Components/Vendor/**",
      // The website: its own package, tsconfig and build (`site/package.json`).
      "site/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [...tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      "import-x": importX,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Deferred v7 migration: these rules flag deliberate, tested patterns (mount-time store sync, latest-value refs,
      // manual memoization in canvas code, mutable test doubles).
      "react-hooks/refs": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/immutability": "off",
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      // `_`-prefixed parameters are unused by design (contract-only bridge methods).
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      globals: { ...globals.browser },
    },
    settings: {
      "import-x/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
      },
    },
    rules: {
      "import-x/no-cycle": ["error", { ignoreExternal: true }],
    },
  },
  {
    // Tests need both aliases (`@/*`, `@test/*`) and browser and node globals.
    files: ["tests/**/*.{ts,tsx}"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    settings: {
      "import-x/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
      },
    },
  },
  {
    // Stock shadcn/ui primitives export helper constants next to components;
    // fast-refresh boundary noise is not useful there.
    files: ["src/Views/Components/Ui/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["@tauri-apps/*", "tauri-plugin-*"],
        },
      ],
    },
  },
  {
    // Placed after the general src rule: in flat config the later rule for the same id wins.
    files: ["src/Domain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "react" }, { name: "react-dom" }],
          patterns: ["@tauri-apps/*", "tauri-plugin-*", "react/*", "react-dom/*"],
        },
      ],
    },
  },
  {
    files: ["src/Infrastructure/Native/Tauri/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": "off",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "import-x/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./src/Domain",
              from: "./src",
              // `except` is resolved relative to `from` (./src).
              except: ["./Domain", "./Shared"],
            },
            {
              target: "./src/Shared",
              from: "./src",
              except: ["./Shared"],
            },
            {
              target: "./src/Application",
              from: "./src",
              except: ["./Application", "./Domain", "./Shared"],
            },
            {
              target: "./src/Infrastructure",
              from: "./src",
              except: ["./Infrastructure", "./Application", "./Domain", "./Shared"],
            },
            {
              target: "./src/Views",
              from: "./src",
              except: ["./Views", "./Application", "./Domain", "./Shared", "./main.tsx"],
            },
            {
              target: "./src/Composition",
              from: "./src",
              except: ["./Composition", "./Application", "./Domain", "./Shared", "./Infrastructure", "./main.tsx"],
            },
            ...VIEW_PURPOSES.flatMap((purpose) => FEATURES.map((feature) => ({
              target: `./src/Views/${purpose}/${feature}`,
              from: `./src/Views/${purpose}`,
              except: [`./${feature}`, ...VIEW_CROSS_CUTTING[purpose]],
            }))),
          ],
        },
      ],
    },
  },
  {
    // Placed last so it overrides the zone rule.
    files: ["src/**/*.{test,spec}.{ts,tsx}"],
    rules: {
      "import-x/no-restricted-paths": "off",
    },
  },
  {
    // Control-flow style enforced alongside the formatter (see the
    // typescript-code-rules skill): every body is braced and logical blocks
    // are separated by a blank line. Brace placement itself is owned by
    // dprint (dprint.json): Allman for declarations, same-line for control
    // flow. ESLint brace-style cannot express that hybrid, so it is not used.
    //
    // Blank-line ownership: dprint never inserts blank lines (it only
    // preserves them), so every required blank line below is an ESLint rule.
    // Imports stay grouped (external || `@/` || relative) with one blank line
    // between groups and after the block. Group order and path alphabetize
    // are lint-enforced below; blank placement between groups is review-level
    // (files deliberately split the relative block into subgroups, which no
    // rank config can express — see skill §27).
    // Object-literal member padding (single-line group vs multi-line method)
    // is skill text: no core rule pads object properties.
    files: ["**/*.{ts,tsx}"],
    rules: {
      curly: ["error", "all"],
      "max-classes-per-file": ["error", 1],
      "lines-between-class-members": ["error", "always", { exceptAfterSingleLine: true }],
      "import-x/newline-after-import": ["error", { count: 1 }],
      "no-multiple-empty-lines": ["error", { max: 1, maxEOF: 0, maxBOF: 0 }],
      "multiline-ternary": ["error", "never"],
      "no-nested-ternary": "error",
      "import-x/no-duplicates": "error",
      // `newlines-between` is `ignore`: subgroup splits stay a human decision.
      "import-x/order": ["error", {
        groups: ["builtin", "external", "internal", "unknown", "parent", "sibling", "index"],
        pathGroups: [{ pattern: "@/**", group: "internal", position: "before" }],
        "newlines-between": "ignore",
        alphabetize: { order: "asc", caseInsensitive: true },
      }],
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: ["if", "for", "while", "switch", "try"] },
        { blankLine: "always", prev: ["if", "for", "while", "switch", "try"], next: "*" },
        { blankLine: "always", prev: "*", next: "return" },
        { blankLine: "always", prev: ["multiline-const", "multiline-let", "multiline-expression", "multiline-block-like"], next: "*" },
        { blankLine: "always", prev: "*", next: ["multiline-const", "multiline-let", "multiline-expression", "multiline-block-like"] },
      ],
    },
  },
  {
    // Test doubles legitimately group several tiny fakes in one file.
    files: ["tests/**/*.{ts,tsx}"],
    rules: {
      "max-classes-per-file": "off",
    },
  },
);
