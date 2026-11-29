
import type { ReactNode } from "react";

import type { CalloutType } from "../remarkCallouts";

import './ArticleCallout.css'

interface ArticleCalloutProps {
  type: CalloutType;
  title: string;
  children: ReactNode;
}

const calloutIcons: Record<CalloutType, string> = {
  note: "💡",
  warning: "⚠️",
  smart: "📘",
};

export function ArticleCallout({
  type,
  title,
  children,
}: ArticleCalloutProps) {
  return (
    <aside
      className={`article-callout article-callout--${type}`}
    >
      <div className="article-callout__header">
        <span
          className="article-callout__icon"
          aria-hidden="true"
        >
          {calloutIcons[type]}
        </span>

        <strong className="article-callout__title">
          {title}
        </strong>
      </div>

      <div className="article-callout__content">
        {children}
      </div>
    </aside>
  );
}
