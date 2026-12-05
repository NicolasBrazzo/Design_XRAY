import * as csstree from "css-tree";

/** A stylesheet of the page: a downloaded file (url) or a sheet without a file (<style>, CSS-in-JS). */
export type StylesheetSource = { url: string | null; text: string };

export type CssSource = {
  /** Custom properties declared anywhere, without duplicates, sorted. */
  variables: string[];
  /** How many times each variable is read with var() in normal declarations (not in other variables). */
  references: Map<string, number>;
  /** The conditions of every @media rule, as written ("screen and (min-width: 48em)"). */
  mediaQueries: string[];
  /** Every @font-face rule, in source order. */
  fontFaces: FontFace[];
};

/** A @font-face rule: where a web font comes from. Only addresses: the font file is never kept. */
export type FontFace = {
  /** Without quotes: "Inter". */
  family: string;
  /** As written: "400", "100 900", "bold". */
  weight: string;
  style: string;
  /** Absolute URLs of the files in src, in order. data: URLs (fonts embedded in the CSS) are left out. */
  src: string[];
  /** The file that declared it; null for <style> and constructed sheets. */
  stylesheet: string | null;
};

const VAR_REFERENCE = /var\(\s*(--[\w-]+)/g;
const URL_IN_SRC = /url\(\s*(['"]?)(.*?)\1\s*\)/g;

/**
 * What the stylesheets say that computed styles lose: the names of the variables and the
 * media queries. One walk per file; values and preludes stay raw text (parsing them is not
 * needed, and it is where broken CSS fails). A file that does not parse is skipped.
 */
export function parseStylesheets(sources: StylesheetSource[], pageUrl?: string): CssSource {
  const variables = new Set<string>();
  const references = new Map<string, number>();
  const mediaQueries: string[] = [];
  const fontFaces: FontFace[] = [];

  for (const source of sources) {
    let ast: csstree.CssNode;
    try {
      ast = csstree.parse(source.text, {
        parseValue: false,
        parseAtrulePrelude: false,
        parseRulePrelude: false,
        parseCustomProperty: false,
        onParseError: () => {},
      });
    } catch {
      continue;
    }

    csstree.walk(ast, (node) => {
      if (node.type === "Declaration") {
        if (node.property.startsWith("--")) {
          variables.add(node.property);
          return;
        }
        for (const [, name] of rawText(node.value).matchAll(VAR_REFERENCE)) {
          references.set(name, (references.get(name) ?? 0) + 1);
        }
      } else if (node.type === "Atrule" && node.name.toLowerCase() === "media" && node.prelude) {
        mediaQueries.push(rawText(node.prelude).trim());
      } else if (node.type === "Atrule" && node.name.toLowerCase() === "font-face" && node.block) {
        const face = fontFaceOf(node.block, source.url ?? pageUrl);
        if (face) fontFaces.push({ ...face, stylesheet: source.url });
      }
    });
  }

  return { variables: [...variables].sort(), references, mediaQueries, fontFaces };
}

function fontFaceOf(block: csstree.Block, base: string | undefined): Omit<FontFace, "stylesheet"> | null {
  const values = new Map<string, string>();
  block.children.forEach((node) => {
    if (node.type === "Declaration") values.set(node.property.toLowerCase(), rawText(node.value).trim());
  });
  const family = unquote(values.get("font-family") ?? "");
  if (family === "") return null;

  const src: string[] = [];
  for (const [, , url] of (values.get("src") ?? "").matchAll(URL_IN_SRC)) {
    if (url.startsWith("data:")) continue;
    try {
      src.push(new URL(url, base).href);
    } catch {
      // A relative URL without a base: nowhere to point to.
    }
  }

  return {
    family,
    weight: values.get("font-weight") ?? "400",
    style: values.get("font-style") ?? "normal",
    src,
  };
}

/** '"Open Sans"' → 'Open Sans'. */
export function unquote(value: string) {
  return value.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
}

function rawText(node: csstree.CssNode): string {
  return node.type === "Raw" ? node.value : csstree.generate(node);
}
