
import { generatePath } from "react-router";

interface ArticleRouteParams {
  id: string;
  volumeSlug: string;
}

/**
 * Формирует публичный URL статьи.
 *
 * Примеры:
 *
 * /learn/javascript/articles/uuid
 * /learn/react/articles/uuid
 * /learn/typescript/articles/uuid
 */
export function getArticleUrl({
  id,
  volumeSlug,
}: ArticleRouteParams): string {
  return generatePath(
    "/learn/:volumeSlug/articles/:id",
    {
      volumeSlug,
      id,
    },
  );
}
