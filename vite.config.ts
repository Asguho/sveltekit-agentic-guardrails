import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: ["src/sv.ts", "src/lint.ts", "src/oxlint-plugin.ts", "src/cli.ts"],
    format: "esm",
    dts: { entry: ["src/lint.ts"] },
    deps: { neverBundle: ["sv", "@sveltejs/sv-utils", "vite-plus", /^vite-plus\//] },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
  lint: {
    ignorePatterns: ["dist/**", "tests/fixture/**"],
    options: { typeAware: true, typeCheck: true },
  },
});
