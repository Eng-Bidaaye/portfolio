// One shared ESLint config for the whole repository (flat config).
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "server/src/generated/**", "server/uploads/**", "server/.test-uploads/**", ".local/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      // allowDeclarations: extending Express's Request type requires `declare global { namespace Express }`.
      "@typescript-eslint/no-namespace": ["error", { allowDeclarations: true }],
    },
  },
  {
    files: ["client/src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks, "jsx-a11y": jsxA11y },
    languageOptions: { globals: globals.browser },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      // ignoreNonDOM: <RequireAuth role="ADMIN"> is our own prop, not an ARIA role. Real DOM elements are still checked.
      "jsx-a11y/aria-role": ["error", { ignoreNonDOM: true }],
    },
  },
  {
    files: ["server/**/*.ts", "client/vite.config.ts", "scripts/**/*.{cjs,js}", "client/public/**/*.js"],
    languageOptions: { globals: { ...globals.node } },
  },
  { files: ["client/public/**/*.js"], languageOptions: { sourceType: "script", globals: globals.browser } },
  // Off here only: scripts/windows/create-db.cjs runs as plain CommonJS during Windows setup, where require() is the correct form.
  { files: ["scripts/**/*.cjs"], languageOptions: { sourceType: "commonjs" }, rules: { "@typescript-eslint/no-require-imports": "off" } },
  prettier,
);
