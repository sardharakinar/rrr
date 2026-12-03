import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const hardcodedColorMessage =
  "Hardcoded colours are not allowed. Add the colour to src/config/theme.config.ts and use a semantic Tailwind class.";

const hardcodedColorPattern =
  "/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])|\\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\\(/";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/config/theme.config.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: `Literal[value=${hardcodedColorPattern}]`, message: hardcodedColorMessage },
        { selector: `TemplateElement[value.raw=${hardcodedColorPattern}]`, message: hardcodedColorMessage },
      ],
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  globalIgnores([".next/**", ".next-e2e/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);

export default eslintConfig;
