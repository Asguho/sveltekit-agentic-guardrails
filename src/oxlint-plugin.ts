import { definePlugin } from "vite-plus/lint/plugins";

import { filenameConventions } from "./rules/filename-conventions.ts";
import { moduleBoundaries } from "./rules/module-boundaries.ts";
import { remoteExports } from "./rules/remote-exports.ts";
import { maxFileLines, noClass, noComments, noEffect, noServerLoad } from "./rules/simple-rules.ts";

export default definePlugin({
  meta: { name: "guardrails" },
  rules: {
    "no-server-load": noServerLoad,
    "no-effect": noEffect,
    "no-class": noClass,
    "no-comments": noComments,
    "max-file-lines": maxFileLines,
    "remote-exports": remoteExports,
    "module-boundaries": moduleBoundaries,
    "filename-conventions": filenameConventions,
  },
});
