
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";

import { authClient } from "@/shared/auth/client";
import { ApiError } from "@/shared/api/client";

import { ArticleMarkdown } from "@/shared/ui/markdown";
import { quizzesQueries } from "@/features/quizzes/queries";
import { Loader } from "@/shared/ui/loader/Loader";

export function QuizResultPage() {
  const { attemptId } = useParams<{
    attemptId: string;
  }>();

  const { data: session, isPending: sessionPending } =
    authClient.useSession();

  const userId = session?.user.id;

  const resultQuery = useQuery({
    ...quizzesQueries.result(
      userId ?? "",
      attemptId ?? "",
    ),
    enabled: Boolean(userId && attemptId),
  });

  if (!attemptId) {
    return <p className="page">Некорректный ID попытки.</p>;
  }

  if (sessionPending) {
    return (
      <Loader
        centered
        size="lg"
        label="Загружаем статьи…"
      />
    );
  }

  if (!userId) {
    return (
      <p className="page">
        Для просмотра результата необходимо войти в аккаунт.
      </p>
    );
  }

  if (resultQuery.isPending) {
    return <p className="page">Загружаем результат...</p>;
  }

  if (resultQuery.isError) {
    const error = resultQuery.error;

    return (
      <div className="page">
        <p role="alert">
          {error instanceof ApiError && error.status === 409
            ? "Попытка ещё не завершена."
            : error instanceof ApiError && error.status === 404
              ? "Результат не найден."
              : "Не удалось загрузить результат."}
        </p>

        <Link to="/my/quiz-attempts">
          Мои попытки
        </Link>
      </div>
    );
  }

  const result = resultQuery.data;

  return (
    <div className="page quiz-result-page">
      <Link to="/my/quiz-attempts">
        ← История попыток
      </Link>

      <header className="quiz-result-header">
        <h1>Результат: {result.quizTitle}</h1>

        <p className="muted">
          Версия теста №{result.versionNumber}
        </p>

        <div
          className={
            result.isPassed
              ? "quiz-result-score quiz-result-passed"
              : "quiz-result-score quiz-result-failed"
          }
        >
          <strong>{result.scorePercent?.toFixed(2)}%</strong>

          <span>
            {result.isPassed
              ? "Тест успешно пройден"
              : "Тест не пройден"}
          </span>

          <p>
            Набрано {result.score} из {result.maxScore} баллов
          </p>
        </div>
      </header>

      <section className="quiz-review">
        <h2>Разбор ответов</h2>

        <div className="quiz-review-list">
          {result.questions.map((question, index) => (
            <article
              key={question.questionVersionId}
              className="quiz-review-card"
            >
              <div className="quiz-review-header">
                <h3>Вопрос {index + 1}</h3>

                <span
                  className={
                    question.isCorrect
                      ? "quiz-review-correct"
                      : "quiz-review-incorrect"
                  }
                >
                  {question.isCorrect
                    ? "✓ Верно"
                    : "✕ Неверно"}
                </span>
              </div>

              <div className="quiz-review-body">
                <ArticleMarkdown content={question.content} />

                <p className="muted">
                  Получено {question.awardedPoints} из{" "}
                  {question.points} баллов
                </p>

                <div className="quiz-review-options">
                  {question.options.map((option) => (
                    <div
                      key={option.id}
                      className={[
                        "quiz-review-option",
                        option.isCorrect
                          ? "quiz-review-option-correct"
                          : "",
                        option.selected && !option.isCorrect
                          ? "quiz-review-option-wrong"
                          : "",
                      ].filter(Boolean).join(" ")}
                    >
                      <span>{option.content}</span>

                      <div className="quiz-review-labels">
                        {option.selected && (
                          <small>Ваш выбор</small>
                        )}

                        {option.isCorrect && (
                          <small>Правильный ответ</small>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {question.explanation && (
                  <div className="quiz-explanation">
                    <strong>Объяснение</strong>
                    <ArticleMarkdown
                      content={question.explanation}
                    />
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="quiz-actions">
        <Link
          className="quiz-primary-button"
          to={`/quizzes/${result.quizId}`}
        >
          Пройти тест ещё раз
        </Link>

        <Link
          className="quiz-secondary-button"
          to="/my/quiz-attempts"
        >
          История попыток
        </Link>
      </div>
    </div>
  );
}
