import path from "node:path";

import { defineRule } from "vite-plus/lint/plugins";

import { appRootOf } from "../architecture.ts";
import { filenameViolation } from "../filenames.ts";

export const filenameConventions = defineRule({
  meta: { type: "suggestion" },
  create: (context) => ({
    Program: (node) => {
      if (context.filename.endsWith(".svelte")) return;
      const appRoot = appRootOf(context.filename);
      if (appRoot === undefined) return;
      const relative = path.posix.relative(
        `${appRoot}/src`,
        context.filename.split(path.sep).join("/"),
      );
      const message = filenameViolation(relative);
      if (message !== undefined) context.report({ node, message });
    },
  }),
});
