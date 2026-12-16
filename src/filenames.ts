import { format, messages } from "./messages.ts";

export const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const SVELTE_EXTENSION = ".svelte";
const PASCAL_COMPONENT = /^[A-Z][a-zA-Z0-9]*\.svelte$/u;
const ROUTE_PARAM = String.raw`\[\[[a-zA-Z_]\w*(?:=[a-z]\w*)?\]\]|\[(?:\.\.\.)?[a-zA-Z_]\w*(?:=[a-z]\w*)?\]`;
const ROUTE_ESCAPE = String.raw`\[x\+[0-9a-fA-F]{2}\]|\[u\+[0-9a-fA-F]{4,6}(?:-[0-9a-fA-F]{4,6})*\]`;
const ROUTE_SEGMENT = new RegExp(`^(?:${ROUTE_PARAM}|${ROUTE_ESCAPE}|[a-z0-9.-])+$`, "u");
const ROUTE_GROUP = /^\([a-z0-9]+(?:-[a-z0-9]+)*\)$/u;
const BRACKETED_OR_LITERAL = /\[[^\]]*\]\]?|[^[]+/gu;
const ROUTE_FILE =
  /^\+(?:(?:page|layout|error)(?:@[^.]*)?\.svelte|(?:page|layout)(?:\.server)?\.(?:ts|js)|server\.(?:ts|js))$/u;
const PARAM_MATCHER = /^[a-z][a-z0-9_]*\.(?:ts|js)$/u;
const MODULE_PARTS =
  /^(?<stem>.*?)(?<suffix>(?:\.adapter\.svelte|\.svelte|\.remote|\.server|\.client|\.d)?(?:\.test|\.spec)?)\.(?<extension>ts|js)$/u;

export const toKebab = (name: string): string =>
  name
    .replaceAll(/(?<lower>[a-z0-9])(?<upper>[A-Z])/gu, "$<lower>-$<upper>")
    .replaceAll(/[^a-zA-Z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "")
    .toLowerCase();

export const toPascal = (name: string): string =>
  toKebab(name)
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");

const toRouteLiteral = (literal: string): string =>
  literal
    .replaceAll(/(?<lower>[a-z0-9])(?<upper>[A-Z])/gu, "$<lower>-$<upper>")
    .toLowerCase()
    .replaceAll(/[^a-z0-9.-]+/gu, "-");

const toRouteSegment = (name: string): string =>
  name.startsWith("(")
    ? `(${toKebab(name)})`
    : name.replaceAll(BRACKETED_OR_LITERAL, (part) =>
        part.startsWith("[") ? part : toRouteLiteral(part),
      );

const isValidDirectory = (name: string, inRoutes: boolean): boolean =>
  KEBAB.test(name) || (inRoutes && (ROUTE_SEGMENT.test(name) || ROUTE_GROUP.test(name)));

const moduleViolation = (name: string): string | undefined => {
  const parts = MODULE_PARTS.exec(name)?.groups;
  if (parts?.stem !== undefined && KEBAB.test(parts.stem)) return undefined;
  const suggestion =
    parts === undefined
      ? toKebab(name)
      : `${toKebab(parts.stem ?? "")}${parts.suffix ?? ""}.${parts.extension ?? "ts"}`;
  return format(messages.filenameModule, { name, suggestion });
};

const fileViolation = (name: string, area: string | undefined): string | undefined => {
  if (name.startsWith("+")) {
    return area === "routes" && ROUTE_FILE.test(name)
      ? undefined
      : format(messages.filenameRouteFile, { name });
  }
  if (name.endsWith(SVELTE_EXTENSION)) {
    return PASCAL_COMPONENT.test(name)
      ? undefined
      : format(messages.filenameComponent, {
          name,
          suggestion: `${toPascal(name.slice(0, -SVELTE_EXTENSION.length))}.svelte`,
        });
  }
  if (area === "params") {
    return PARAM_MATCHER.test(name)
      ? undefined
      : format(messages.filenameParamMatcher, {
          name,
          suggestion: name.toLowerCase().replaceAll("-", "_"),
        });
  }
  return moduleViolation(name);
};

export const filenameViolation = (relativeToSrc: string): string | undefined => {
  const segments = relativeToSrc.split("/");
  const name = segments.at(-1) ?? "";
  const directories = segments.slice(0, -1);
  const area = directories[0];
  const invalidIndex = directories.findIndex(
    (directory, index) => !isValidDirectory(directory, area === "routes" && index > 0),
  );
  const invalidDirectory = directories[invalidIndex];
  if (invalidDirectory !== undefined) {
    const inRoutes = area === "routes" && invalidIndex > 0;
    return format(messages.filenameDirectory, {
      name: invalidDirectory,
      suggestion: inRoutes ? toRouteSegment(invalidDirectory) : toKebab(invalidDirectory),
    });
  }
  return fileViolation(name, area);
};
