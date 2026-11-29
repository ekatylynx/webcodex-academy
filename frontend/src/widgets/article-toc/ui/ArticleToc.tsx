import type { TocHeading } from "@/shared/lib/headings";

interface ArticleTocProps {
  headings: TocHeading[];
}

export function ArticleToc({
  headings,
}: ArticleTocProps) {
  if (headings.length === 0) {
    return null;
  }

  return (
    <nav className="article-toc" aria-label="Оглавление статьи">
      <h2 className="article-toc-title">В этой статье</h2>
      <ul>
        {headings.map((heading) => (
          <li
            key={heading.id}
            className={
              heading.level === 3
                ? "toc-item toc-item-nested"
                : "toc-item"
            }
          >
            <a href={`#${heading.id}`}>
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
