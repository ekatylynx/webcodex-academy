
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { Link } from "react-router";

import { authClient } from "@/shared/auth/client";
import { favoritesApi } from "@/features/favorites/api";
import {
  favoritesKeys,
  favoritesQueries,
} from "@/features/favorites/queries";
import { Loader } from "@/shared/ui/loader/Loader";

type RemoveItem =
  | { kind: "article"; id: string }
  | { kind: "quiz"; id: string };

const difficultyLabels: Record<number, string> = {
  1: "Beginner",
  2: "Intermediate",
  3: "Advanced",
};

export function FavoritesPage() {
  const { data: session, isPending: sessionPending } =
    authClient.useSession();

  const queryClient = useQueryClient();
  const userId = session?.user.id;

  const { data, isPending, isError } = useQuery({
    ...favoritesQueries.list(userId ?? ""),
    enabled: Boolean(userId),
  });

  const removeMutation = useMutation({
    mutationFn: ({ kind, id }: RemoveItem) =>
      kind === "article"
        ? favoritesApi.removeArticle(id)
        : favoritesApi.removeQuiz(id),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: favoritesKeys.all,
      });
    },
  });

  if (sessionPending) {
    return (<Loader
      centered
      size="lg"
      label="Проверка авторизации..."
    />)
  }

  if (!userId) {
    return (
      <div className="page">
        <h1>Избранное</h1>
        <p>Войдите через Яндекс, чтобы видеть сохранённые материалы.</p>
      </div>
    );
  }

  if (isPending) {
    return <Loader
      centered
      size="lg"
      label="Загрузка..."
    />
  }

  if (isError || !data) {
    return (
      <p role="alert">
        Не удалось загрузить избранное.
      </p>
    );
  }

  return (
    <div className="page favorites-page">
      <h1>Избранное</h1>

      {removeMutation.isError && (
        <p role="alert">
          Не удалось удалить материал.
        </p>
      )}

      <section>
        <h2>Статьи ({data.articles.length})</h2>

        {data.articles.length === 0 ? (
          <p className="muted">
            Вы пока не сохранили ни одной статьи.
          </p>
        ) : (
          <div className="favorites-list">
            {data.articles.map((article) => (
              <div
                key={article.articleId}
                className="favorite-item"
              >
                <Link
                  to={`/learn/${article.volumeSlug}/articles/${article.articleId}`}
                >
                  {article.title}
                </Link>

                <button
                  type="button"
                  disabled={removeMutation.isPending}
                  onClick={() =>
                    removeMutation.mutate({
                      kind: "article",
                      id: article.articleId,
                    })
                  }
                >
                  Удалить
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2>Тесты ({data.quizzes.length})</h2>

        {data.quizzes.length === 0 ? (
          <p className="muted">
            Сохранённых тестов пока нет.
          </p>
        ) : (
          <div className="favorites-list">
            {data.quizzes.map((quiz) => (
              <div
                key={quiz.quizId}
                className="favorite-item"
              >
                <div>
                  <Link to={`/quizzes/${quiz.quizId}`}>
                    {quiz.title}
                  </Link>
                  <p className="muted">
                    {difficultyLabels[quiz.difficulty]}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={removeMutation.isPending}
                  onClick={() =>
                    removeMutation.mutate({
                      kind: "quiz",
                      id: quiz.quizId,
                    })
                  }
                >
                  Удалить
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
