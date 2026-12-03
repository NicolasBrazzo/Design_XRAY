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
};

const VAR_REFERENCE = /var\(\s*(--[\w-]+)/g;

/**
 * What the stylesheets say that computed styles lose: the names of the variables and the
 * media queries. One walk per file; values and preludes stay raw text (parsing them is not
 * needed, and it is where broken CSS fails). A file that does not parse is skipped.
 */
export function parseStylesheets(sources: StylesheetSource[]): CssSource {
  const variables = new Set<string>();
  const references = new Map<string, number>();
  const mediaQueries: string[] = [];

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
      }
    });
  }

  return { variables: [...variables].sort(), references, mediaQueries };
}

function rawText(node: csstree.CssNode): string {
  return node.type === "Raw" ? node.value : csstree.generate(node);
}
