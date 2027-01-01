import tseslint from "typescript-eslint";
import { createSmoothSpaLintConfig } from "@kahitsan/plugin-sdk/eslint";

export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "playwright-report/**",
      "test-results/**",
      "scripts/**",
      "e2e/**",
      "src/icons/**",
      "*.config.*",
      "tailwind.js",
    ],
  },
  ...createSmoothSpaLintConfig({
    files: ["src/**/*.{ts,tsx}"],
    strict: true,
    parser: tseslint.parser,
    languageOptions: {
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
  }),
  {
    name: "ksui/modal-overlay-allowlist",
    files: ["src/components/base/Modal.tsx"],
    rules: {
      "hilinga/no-handrolled-modal-overlay": "off",
    },
  },
  {
    name: "ksui/tests-relax-solid-reactivity",
    files: ["src/**/*.test.{ts,tsx}", "src/**/*.spec.{ts,tsx}"],
    rules: {
      "solid/reactivity": "off",
      "solid/no-destructure": "off",
    },
  },
];
