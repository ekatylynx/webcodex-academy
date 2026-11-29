
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";

import { catalogQueries } from "@/shared/api/catalog/queries";
// import { CatalogTree } from "@/widgets/catalog-tree/ui/CatalogTree";
import { ArticleToc } from "../../../widgets/article-toc/ui/ArticleToc";
import { ArticleMarkdown } from "../../../shared/ui/markdown/ui/ArticleMarkdown";
import { ArticleNavigation } from "@/features/article-navigation/ui/ArticleNavigation";
import { extractHeadings } from "@/shared/lib/headings";
import { ApiError } from "@/shared/api/client";

import './ArticlePage.css'
import { ArticleBreadcrumbs } from "@/widgets/breadcrumbs";
import { ArticleHeader } from "@/shared/ui/article-header/ui/ArticleHeader";
import { ArticleSidebar } from "./ArticleSidebar";
import { ArticleQuizzes } from "@/features/quizzes/ArticleQuizzes";
import { Loader } from "@/shared/ui/loader/Loader";
import { ArticleAssistant } from "@/features/ai";
import { authClient } from "@/shared/auth/client";
// TODO: Исправить FSD структуру
// TODO: CatalogTree в sidebar

export function ArticlePage() {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;
  
  const { volumeSlug, articleId } = useParams<{
    volumeSlug: string;
    articleId: string;
  }>();

  const articleQuery = useQuery({
    ...catalogQueries.article(articleId ?? ""),
    enabled: Boolean(articleId),
  });

  const volumeQuery = useQuery({
    ...catalogQueries.volume(volumeSlug ?? ""),
    enabled: Boolean(volumeSlug),
  });

  const headings = useMemo(
    () => extractHeadings(articleQuery.data?.content ?? ""),
    [articleQuery.data?.content],
  );

  if (!volumeSlug || !articleId) {
    return <p>Некорректный адрес статьи.</p>;
  }

  if (articleQuery.isPending || volumeQuery.isPending) {
    return (<Loader
      centered
      size="lg"
      label="Загружаем статьи…"
    />)
  }

  if (articleQuery.error || volumeQuery.error) {
    const error = articleQuery.error ?? volumeQuery.error;

    if (error instanceof ApiError && error.status === 404) {
      return <p>Статья не найдена.</p>;
    }

    return <p role="alert">Не удалось загрузить статью.</p>;
  }

  const article = articleQuery.data;
  const volume = volumeQuery.data;

  if (!article || !volume) {
    return null;
  }

  const section = volume.sections.find((section) =>
    section.chapters.some((chapter) =>
      chapter.articles.some((item) => item.id === article.id),
    ),
  );

  // const chapter = section?.chapters.find((chapter) =>
  //   chapter.articles.some((item) => item.id === article.id),
  // );

  if (!section) {
    return <p>Статья не найдена в этом томе.</p>;
  }

  return (
    <>
      <ArticleSidebar
        volume={volume}
        activeArticleId={article.id}
      />

      <main className="reader-content">
        <div className="article-inner">
          <ArticleBreadcrumbs
            volumeSlug={volume.slug}
            volumeTitle={volume.title}
            sectionTitle={section.title}
          />

          <article>
            <ArticleHeader
              title={article.title}
              summary={article.summary}
              estimatedReadMinutes={article.estimatedReadMinutes}
              articleId={article.id}
            />
            <ArticleAssistant
              articleId={article.id}
              userKey={userId}
            >
              <ArticleMarkdown content={article.content} />
            </ArticleAssistant>

          </article>

          <ArticleQuizzes articleId={article.id} />

          <ArticleNavigation
            volume={volume}
            articleId={article.id}
          />
        </div>
      </main>

      <aside className="reader-toc-sidebar">
        <ArticleToc headings={headings} />
      </aside>
    </>
  );
}
