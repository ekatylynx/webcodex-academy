
import type { Root } from "mdast";
import type {} from "mdast-util-directive";
import { visit } from "unist-util-visit";

export const CALLOUT_TYPES = [
  "note",
  "warning",
  "smart",
] as const;

export type CalloutType =
  (typeof CALLOUT_TYPES)[number];

export const DEFAULT_CALLOUT_TITLES: Record<
  CalloutType,
  string
> = {
  note: "На заметку",
  warning: "Предупреждение",
  smart: "Важно знать",
};

export function isCalloutType(
  value: unknown,
): value is CalloutType {
  return (
    typeof value === "string" &&
    CALLOUT_TYPES.some((type) => type === value)
  );
}

export function remarkCallouts() {
  return (tree: Root) => {
    visit(tree, "containerDirective", (node) => {
      if (!isCalloutType(node.name)) {
        return;
      }

      const type = node.name;
      const rawHeader = node.attributes?.header;

      const title =
        typeof rawHeader === "string" &&
        rawHeader.trim().length > 0
          ? rawHeader.trim().slice(0, 120)
          : DEFAULT_CALLOUT_TITLES[type];

      const data = node.data ?? (node.data = {});

      // Контейнер Markdown преобразуется в div.
      data.hName = "div";

      // Эти атрибуты прочитает ArticleMarkdown.
      data.hProperties = {
        "data-callout-type": type,
        "data-callout-title": title,
      };
    });
  };
}
