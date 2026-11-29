
import GithubSlugger from "github-slugger";
import { toString } from "mdast-util-to-string";
import { unified } from "unified";
import remarkParse from "remark-parse";
import type { Root } from "mdast";

export interface TocHeading {
  id: string;
  text: string;
  level: number;
}

/**
 * Получаем заголовки h2 и h3 для оглавления статьи.
 */
export function extractHeadings(
  markdown: string,
): TocHeading[] {
  const tree = unified()
    .use(remarkParse)
    .parse(markdown) as Root;

  const slugger = new GithubSlugger();
  const headings: TocHeading[] = [];

  for (const node of tree.children) {
    if (node.type !== "heading") {
      continue;
    }

    const text = toString(node);
    const id = slugger.slug(text);

    // Учитываем также h1 и остальные уровни,
    // чтобы ID совпадали с rehype-slug.
    if (node.depth === 2 || node.depth === 3) {
      headings.push({
        id,
        text,
        level: node.depth,
      });
    }
  }

  return headings;
}
