
import { Link, useNavigate } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { authClient } from "@/shared/auth/client";
import { progressApi } from "@/features/progress/api";
import { progressKeys } from "@/features/progress/queries";

import { orderedArticles } from "../lib/orderedArticles";
import './ArticleNavigation.css';

import type {
  VolumeDetails,
} from "@/shared/types/catalog/types";
import { recommendationKeys } from "@/features/recommendations/queries";

interface ArticleNavigationProps {
  volume: VolumeDetails;
  articleId: string;
}

export function ArticleNavigation({
  volume,
  articleId,
}: ArticleNavigationProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session, isPending: sessionLoading } =
    authClient.useSession();

  const articles = orderedArticles(volume);
  const currentIndex = articles.findIndex(
    (article) => article.id === articleId,
  );

  const previous = articles[currentIndex - 1];
  const next = articles[currentIndex + 1];

  const completeMutation = useMutation({
    mutationFn: () => progressApi.completeArticle(articleId),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: progressKeys.all,
        }),

        queryClient.invalidateQueries({
          queryKey: recommendationKeys.all,
        }),
      ]);

      if (next) {
        navigate(
          `/learn/${volume.slug}/articles/${next.id}`,
        );
      }
    },
  });

  if (currentIndex === -1) {
    return null;
  }

  async function handleComplete() {
    if (!session?.user) {
      await authClient.signIn.social({
        provider: "yandex",
        callbackURL: window.location.pathname,
      });

      return;
    }

    completeMutation.mutate();
  }

  return (
    <nav
      className="article-navigation"
      aria-label="Навигация по статьям"
    >
      {previous ? (
        <Link
          className="article-nav-link"
          to={`/learn/${volume.slug}/articles/${previous.id}`}
        >
          <span>← Предыдущая статья</span>
          <strong>{previous.title}</strong>
        </Link>
      ) : (
        <div />
      )}

      <div className="article-nav-actions">
        <button
          type="button"
          className="article-complete-button"
          disabled={
            sessionLoading ||
            completeMutation.isPending
          }
          onClick={() => void handleComplete()}
        >
          {completeMutation.isPending
            ? "Сохраняем прогресс..."
            : !session?.user
              ? "Войти, чтобы завершить статью"
              : next
                ? `Завершить и перейти: ${next.title} →`
                : "Завершить статью"}
        </button>

        {completeMutation.isError && (
          <p role="alert">
            Не удалось сохранить прогресс.
            Попробуйте ещё раз.
          </p>
        )}

        {completeMutation.isSuccess && !next && (
          <p>Статья успешно завершена!</p>
        )}
      </div>
    </nav>
  );
}
