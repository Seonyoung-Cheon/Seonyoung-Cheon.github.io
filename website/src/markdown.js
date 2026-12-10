import { Marked } from "marked";

/**
 * Create a Markdown renderer that prefixes site-relative links and images
 * (paths starting with "/") with the configured base path.
 */
export function createMarkdown(withBase) {
  const marked = new Marked({
    gfm: true,
    walkTokens(token) {
      if ((token.type === "image" || token.type === "link") && token.href?.startsWith("/")) {
        token.href = withBase(token.href);
      }
    },
  });
  return {
    block: (src) => marked.parse(src ?? ""),
    inline: (src) => marked.parseInline(src ?? ""),
  };
}

/** Collect every image path referenced in a Markdown document. */
export function collectImagePaths(src) {
  const paths = [];
  const marked = new Marked({
    walkTokens(token) {
      if (token.type === "image") paths.push(token.href);
    },
  });
  marked.parse(src ?? "");
  return paths;
}

/**
 * Split an article body into its first-level heading (used as the title)
 * and the remaining Markdown.
 */
export function splitTitle(body) {
  const match = body.match(/^\s*#\s+(.+?)\s*#*\s*$/m);
  if (!match) return { title: null, rest: body };
  const before = body.slice(0, match.index);
  if (before.trim() !== "") return { title: null, rest: body };
  return { title: match[1], rest: body.slice(match.index + match[0].length) };
}

/** First paragraph of Markdown as plain text, for summaries. */
export function firstParagraph(src) {
  const block = (src ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !p.startsWith("!") && !p.startsWith("#") && !p.startsWith("```"));
  if (!block) return "";
  return block
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
