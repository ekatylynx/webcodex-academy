
import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";

import { authClient } from "@/shared/auth/client";
import { ApiError } from "@/shared/api/client";
import { quizzesApi } from "@/features/quizzes/api";
import {
  quizKeys,
  quizzesQueries,
} from "@/features/quizzes/queries";
import { difficultyLabels } from "@/features/quizzes/types";
import { FavoriteQuizButton } from "@/features/quizzes/FavoriteQuizButton";
import { Loader } from "@/shared/ui/loader/Loader";

export function QuizDetailsPage() {
  const { quizId } = useParams<{ quizId: string }>();

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [authError, setAuthError] = useState(false);

  const { data: session, isPending: sessionPending } =
    authClient.useSession();

  const userId = session?.user.id;

  const quizQuery = useQuery({
    ...quizzesQueries.detail(quizId ?? ""),
    enabled: Boolean(quizId),
  });

  const startMutation = useMutation({
    mutationFn: () => quizzesApi.startAttempt(quizId!),

    onSuccess: (attempt) => {
      if (userId) {
        void queryClient.invalidateQueries({
          queryKey: quizKeys.history(userId),
        });
      }

      void navigate(`/quiz-attempts/${attempt.id}`);
    },
  });

  async function handleStart() {
    if (!quizId) return;

    if (!userId) {
      setAuthError(false);

      try {
        const result = await authClient.signIn.social({
          provider: "yandex",
          callbackURL: `/quizzes/${quizId}`,
        });

        if (result.error) {
          setAuthError(true);
        }
      } catch {
        setAuthError(true);
      }

      return;
    }

    startMutation.mutate();
  }

  if (quizQuery.isPending) {
    return (
      <Loader
        centered
        size="lg"
        label="Загрузка теста..."
      />
    );
  }

  if (quizQuery.isError) {
    const notFound =
      quizQuery.error instanceof ApiError &&
      quizQuery.error.status === 404;

    return (
      <p className="page" role="alert">
        {notFound
          ? "Тест не найден."
          : "Не удалось загрузить тест."}
      </p>
    );
  }

  const quiz = quizQuery.data;

  return (
    <div className="page quiz-details">
      <Link to="/quizzes">← Все тесты</Link>

      <h1>{quiz.title}</h1>

      <p className="muted">{quiz.description}</p>

      <div className="quiz-details-stats">
        <div>
          <strong>{quiz.questions.length}</strong>
          <span>Вопросов</span>
        </div>

        <div>
          <strong>{difficultyLabels[quiz.difficulty]}</strong>
          <span>Сложность</span>
        </div>

        <div>
          <strong>{quiz.passingScore}%</strong>
          <span>Проходной балл</span>
        </div>
      </div>

      <p className="muted">
        При повторном прохождении создаётся новая попытка.
        Результаты предыдущих попыток сохраняются.
      </p>

      <div className="quiz-actions">
        <button
          type="button"
          className="quiz-primary-button"
          onClick={() => void handleStart()}
          disabled={sessionPending || startMutation.isPending}
        >
          {startMutation.isPending
            ? "Создаём попытку..."
            : userId
              ? "Начать тест"
              : "Войти через Яндекс и начать"}
        </button>

        <FavoriteQuizButton quizId={quiz.id} />
      </div>

      {(authError || startMutation.isError) && (
        <p role="alert" className="quiz-error">
          Не удалось начать тестирование.
          Попробуйте ещё раз.
        </p>
      )}
    </div>
  );
}
