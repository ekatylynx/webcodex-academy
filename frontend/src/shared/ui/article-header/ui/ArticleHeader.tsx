import { FavoriteArticleButton } from '@/features/favorites/ui/FavoriteArticleButton';
import './ArticleHeader.css'

interface ArticleHeaderProps {
  title: string;
  summary?: string | null;
  estimatedReadMinutes?: number | null;
  articleId: string;
}

export function ArticleHeader({
  title,
  summary,
  estimatedReadMinutes,
  articleId,
}: ArticleHeaderProps) {
  return (
    <header className="article-header">
      <div className="article-title-row">
        <h1>{title}</h1>
        <FavoriteArticleButton articleId={articleId} />
      </div>
      {summary && (
        <p className="muted">{summary}</p>
      )}

      {estimatedReadMinutes != null && (
        <span className="reading-time">
          ~{estimatedReadMinutes} мин чтения
        </span>
      )}
    </header>
  );
}
