import { format, messages } from "./messages.ts";

export type SvelteFinding = { readonly line: number; readonly message: string };

const SCRIPT_BLOCK = /<script\b[^>]*>[\s\S]*?<\/script>/gu;
const STYLE_BLOCK = /<style\b[^>]*>[\s\S]*?<\/style>/gu;
const MARKUP_COMMENT = /<!--[\s\S]*?-->/gu;
const CSS_COMMENT = /\/\*[\s\S]*?\*\//gu;

const blankOut = (block: string): string => block.replaceAll(/[^\n]/gu, " ");

const lineAt = (source: string, index: number): number => source.slice(0, index).split("\n").length;

export const countLines = (source: string): number => {
  const lines = source.split("\n").length;
  return source.endsWith("\n") ? lines - 1 : lines;
};

const commentFindings = (source: string): SvelteFinding[] => {
  const withoutScripts = source.replaceAll(SCRIPT_BLOCK, blankOut);
  const styleBlocks = [...withoutScripts.matchAll(STYLE_BLOCK)];
  const markup = withoutScripts.replaceAll(STYLE_BLOCK, blankOut);
  const markupComments = [...markup.matchAll(MARKUP_COMMENT)].map((match) => match.index);
  const cssComments = styleBlocks.flatMap((block) =>
    [...block[0].matchAll(CSS_COMMENT)].map((match) => block.index + match.index),
  );
  return [...markupComments, ...cssComments]
    .toSorted((left, right) => left - right)
    .map((index) => ({ line: lineAt(source, index), message: messages.noComments }));
};

export const checkSvelteSource = (source: string, maxLines: number): SvelteFinding[] => {
  const lines = countLines(source);
  const lengthFindings =
    lines > maxLines
      ? [{ line: 1, message: format(messages.maxFileLines, { lines, max: maxLines }) }]
      : [];
  return [...lengthFindings, ...commentFindings(source)];
};
