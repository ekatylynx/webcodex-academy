
import { isValidElement } from "react";
import type { ReactNode } from "react";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import remarkDirective from "remark-directive";

import { CodeBlock } from "../../CodeBlock/ui/CodeBlock";
import {
  isCalloutType,
  DEFAULT_CALLOUT_TITLES,
  remarkCallouts,
} from "../remarkCallouts";

import { ArticleCallout } from "../components/ArticleCallout";

import './ArticleMarkdown.css';

interface ArticleMarkdownProps {
  content: string;
}

interface CodeProps {
  className?: string;
  children?: ReactNode;
}

export function ArticleMarkdown({
  content,
}: ArticleMarkdownProps) {
  return (
    <div className="markdown-content">
      <Markdown
        remarkPlugins={[remarkGfm, remarkDirective, remarkCallouts]}
        rehypePlugins={[rehypeSlug]}
        components={{
          pre({ children }) {
            if (!isValidElement<CodeProps>(children)) {
              return <pre>{children}</pre>;
            }

            const className = children.props.className ?? "";

            const language =
              /language-([\w-]+)/.exec(className)?.[1] ?? "text";

            const code = String(
              children.props.children ?? "",
            ).replace(/\n$/, "");

            return (
              <CodeBlock
                code={code}
                language={language}
              />
            );
          },

          div({ node, children, ...props }) {
            const type =
              node?.properties?.["data-callout-type"];

            // Если это не наш информационный блок,
            // отображаем обычный div.
            if (!isCalloutType(type)) {
              return (
                <div {...props}>
                  {children}
                </div>
              );
            }

            const rawTitle =
              node?.properties?.["data-callout-title"];

            const title =
              typeof rawTitle === "string" && rawTitle.trim()
                ? rawTitle
                : DEFAULT_CALLOUT_TITLES[type];

            return (
              <ArticleCallout
                type={type}
                title={title}
              >
                {children}
              </ArticleCallout>
            );
          },
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
