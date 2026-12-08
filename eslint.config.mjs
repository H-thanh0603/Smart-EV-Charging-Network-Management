import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // UI pages still have legacy any/hook warnings; backend dirs are enforced as errors below.
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-require-imports": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react/no-unescaped-entities": "warn",
    },
  },
  {
    files: ["src/lib/**/*.ts", "src/app/api/**/*.ts", "src/ocpp/**/*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    files: ["src/app/api/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.property.name='json'][callee.object.name=/^(req|request)$/]",
          message: "Do not call req.json() directly in API routes — use parseOrThrow(req, schema) from @/lib/validation.",
        },
        {
          selector: "MemberExpression[object.object.name='process'][object.property.name='env']",
          message: "Do not read process.env directly in API routes — use getEnv/getOptionalEnv/isProduction from @/lib/env.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "mobile/**",
    "rust/**",
    "docs/**",
  ]),
]);

export default eslintConfig;
