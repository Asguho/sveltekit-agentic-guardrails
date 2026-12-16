import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { KEBAB, toKebab, toPascal } from "./filenames.ts";

export type SliceKind = "feature" | "entity";

type ScaffoldFile = { readonly file: string; readonly content: string };

const LAYER_DIRECTORY = { feature: "features", entity: "entities" } as const;

const featureFiles = (name: string, src: string): ScaffoldFile[] => {
  const options = existsSync(path.join(src, "lib/features/auth/auth.remote.ts"))
    ? '{ access: "authenticated" }, '
    : "";
  const component = toPascal(name);
  const value = component.charAt(0).toLowerCase() + component.slice(1);
  return [
    {
      file: "index.ts",
      content: `export { default as ${component} } from "./components/${component}.svelte";\n`,
    },
    {
      file: `components/${component}.svelte`,
      content: `<script lang="ts">
  import { get${component} } from "../${name}.remote.ts";

  const ${value} = await get${component}();
</script>

<p>{${value}.title}</p>
`,
    },
    {
      file: `${name}.remote.ts`,
      content: `import { query } from "#lib/server/rpc.ts";

import { load${component} } from "./server/index.ts";

export const get${component} = query(${options}() => load${component}());
`,
    },
    {
      file: "server/index.ts",
      content: `export { load${component} } from "./load.ts";\n`,
    },
    {
      file: "server/load.ts",
      content: `export const load${component} = (): { readonly title: string } => ({ title: "${component}" });\n`,
    },
  ];
};

const entityFiles = (name: string): ScaffoldFile[] => [
  { file: "index.ts", content: `export type { ${toPascal(name)} } from "./model.ts";\n` },
  { file: "model.ts", content: `export type ${toPascal(name)} = {\n  readonly id: string;\n};\n` },
];

export const scaffold = (kind: SliceKind, name: string, src: string): string[] => {
  if (!KEBAB.test(name)) {
    throw new Error(`Slice names are kebab-case: use '${toKebab(name)}' instead of '${name}'.`);
  }
  const directory = path.join(src, "lib", LAYER_DIRECTORY[kind], name);
  if (existsSync(directory)) throw new Error(`${directory} already exists.`);
  const files = kind === "feature" ? featureFiles(name, src) : entityFiles(name);
  return files.map(({ file, content }) => {
    const target = path.join(directory, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
    return target;
  });
};

export const nextStep = (kind: SliceKind, name: string): string =>
  kind === "feature"
    ? `Render it from a route: import { ${toPascal(name)} } from "#lib/features/${name}/index.ts";`
    : `Import it from a feature: import type { ${toPascal(name)} } from "#lib/entities/${name}/index.ts";`;
