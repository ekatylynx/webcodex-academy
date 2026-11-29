import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { authClient } from "@/shared/auth/client";
import { quizzesQueries } from "@/features/quizzes/queries";
import type { AttemptHistoryItem } from "@/features/quizzes/types";
import { Loader } from "@/shared/ui/loader/Loader";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function AttemptCard({
  attempt,
}: {
  attempt: AttemptHistoryItem;
}) {
  return (
    <article className="quiz-history-card">
      <div>
        <h3>{attempt.quizTitle}</h3>

        <p className="muted">
          Версия {attempt.versionNumber}
          {" · "}
          {formatDate(attempt.startedAt)}
        </p>

        {attempt.status === "completed" && (
          <p>
            {attempt.scorePercent?.toFixed(2)}% ·{" "}
            {attempt.isPassed ? "Пройден" : "Не пройден"}
          </p>
        )}

        {attempt.status === "in_progress" && (
          <p className="muted">Не завершён</p>
        )}

        {attempt.status === "abandoned" && (
          <p className="muted">Прекращён</p>
        )}

        {attempt.status === "completed" ? (
          <Link
            to={`/quiz-attempts/${attempt.id}/result`}
          >
            Посмотреть результат
          </Link>
        ) : attempt.status === "in_progress" ? (
          <Link to={`/quiz-attempts/${attempt.id}`}>
            Продолжить
          </Link>
        ) : null}
      </div>
    </article>
  );
}

export function QuizHistoryPage() {
  const { data: session, isPending: sessionPending } =
    authClient.useSession();

  const userId = session?.user.id;

  const historyQuery = useQuery({
    ...quizzesQueries.history(userId ?? ""),
    enabled: Boolean(userId),
  });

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
      <div className="page">
        <h1>Мои попытки</h1>
        <p>Войдите через Яндекс для просмотра истории.</p>
      </div>
    );
  }

  if (historyQuery.isPending) {
    return <p className="page">Загрузка истории...</p>;
  }

  if (historyQuery.isError) {
    return (
      <p className="page" role="alert">
        Не удалось загрузить историю тестирования.
      </p>
    );
  }

  const attempts = historyQuery.data;

  const active = attempts.filter(
    (item) => item.status === "in_progress",
  );

  const finished = attempts.filter(
    (item) => item.status !== "in_progress",
  );

  return (
    <div className="page quiz-history-page">
      <Link to="/quizzes">← Каталог тестов</Link>

      <h1>Мои попытки</h1>

      {attempts.length === 0 ? (
        <p>Вы пока не проходили тесты.</p>
      ) : (
        <>
          {active.length > 0 && (
            <section>
              <h2>Незавершённые ({active.length})</h2>

              <div className="quiz-history-list">
                {active.map((attempt) => (
                  <AttemptCard
                    key={attempt.id}
                    attempt={attempt}
                  />
                ))}
              </div>
            </section>
          )}

          <section>
            <h2>История прохождений ({finished.length})</h2>

            {finished.length === 0 ? (
              <p className="muted">
                Завершённых попыток пока нет.
              </p>
            ) : (
              <div className="quiz-history-list">
                {finished.map((attempt) => (
                  <AttemptCard
                    key={attempt.id}
                    attempt={attempt}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
