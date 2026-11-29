
import { Link } from "react-router";
import type { Chapter, VolumeDetails } from "@/shared/types/catalog/types";
import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/shared/auth/client";
import { progressQueries } from "@/features/progress/queries";

// TODO: перенести потом компонент в features

import './CatalogTree.css'

interface CatalogTreeProps {
  volume: VolumeDetails;
  activeArticleId?: string;
}

export function CatalogTree({
  volume,
  activeArticleId,
}: CatalogTreeProps) {
  const { data: session } = authClient.useSession();

  const { data: progress } = useQuery({
    ...progressQueries.articles(session?.user.id ?? ""),
    enabled: Boolean(session?.user.id),
  });

  const completedArticleIds = new Set(
    progress
      ?.filter((item) => item.status === "completed")
      .map((item) => item.articleId) ?? [],
  );

  function renderChapters(
    chapters: Chapter[],
    parentId: string | null,
    depth = 0,
  ): React.ReactNode {
    return chapters
      .filter((chapter) => chapter.parentId === parentId)
      .map((chapter) => (
        <div key={chapter.id} className="chapter">
          <h4 className="chapter_title">
            {chapter.title}
          </h4>

          <ul className="article_link" style={{ paddingLeft: `${depth * 12 + 16}px` }}>
            {chapter.articles.map((article) => (
              <li key={article.id}>
                <Link
                  className="catalog-article-link"
                  aria-current={
                    activeArticleId === article.id
                      ? "page"
                      : undefined
                  }
                  to={`/learn/${volume.slug}/articles/${article.id}`}
                >
                  <span>{article.title}</span>

                  {completedArticleIds.has(article.id) && (
                    <span
                      className="catalog-completed"
                      aria-label="Статья прочитана"
                      title="Прочитано"
                    >
                      ✔
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>

          {renderChapters(chapters, chapter.id, depth + 1)}
        </div>
      ));
  }

  return (
    <nav aria-label="Содержание учебного тома">
      {volume.sections.map((section) => (
        <section key={section.id} className="catalog-section">
          {/* TODO: возможно надо вернуть */}
          {/* <h3>{section.title}</h3> */}
          {renderChapters(section.chapters, null)}
        </section>
      ))}
    </nav>
  );
}
