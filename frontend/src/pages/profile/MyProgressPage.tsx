
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { authClient } from "@/shared/auth/client";
import { LoginButton } from "@/shared/auth/components/LoginButton";
import { progressQueries } from "@/features/progress/queries";
import { Loader } from "@/shared/ui/loader/Loader";
import { LearningRecommendations } from "@/features/recommendations/LearningRecommendations";

import './MyProgressPage.css';

const difficultyLabels = {
  1: "Начальный",
  2: "Средний",
  3: "Продвинутый",
} as const;

function formatPercent(value: number) {
  return `${value.toLocaleString("ru-RU", {
    maximumFractionDigits: 2,
  })}%`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

interface MetricCardProps {
  title: string;
  value: string | number;
  description?: string;
}

function MetricCard({
  title,
  value,
  description,
}: MetricCardProps) {
  return (
    <div className="dashboard-metric">
      <span>{title}</span>
      <strong>{value}</strong>

      {description && (
        <small>{description}</small>
      )}
    </div>
  );
}

export function MyProgressPage() {
  const { data: session, isPending: sessionPending } =
    authClient.useSession();

  const userId = session?.user.id;

  const dashboardQuery = useQuery({
    ...progressQueries.dashboard(userId ?? ""),
    enabled: Boolean(userId),
  });

  if (sessionPending) {
    return (
      <p className="page">
        Проверяем авторизацию...
      </p>
    );
  }

  if (!userId) {
    return (
      <main className="page">
        <h1>Мой прогресс</h1>

        <p className="muted">
          Войдите через Яндекс, чтобы видеть
          свои результаты обучения.
        </p>

        <LoginButton callbackURL="/my/progress" />
      </main>
    );
  }

  if (dashboardQuery.isPending) {
    return (
      <Loader
        centered
        size="lg"
        label="Загрузка статистики..."
    />
    );
  }

  if (dashboardQuery.isError) {
    return (
      <main className="page">
        <p role="alert">
          Не удалось загрузить статистику.
        </p>

        <button
          type="button"
          onClick={() => void dashboardQuery.refetch()}
        >
          Повторить запрос
        </button>
      </main>
    );
  }

  const data = dashboardQuery.data;
  const { articles, quizzes } = data;

  return (
    <main className="page my-progress-page">
      <header className="my-progress-header">
        <div>
          <h1>Мой прогресс</h1>

          <p className="muted">
            Результаты изучения материалов
            и проверки знаний.
          </p>
        </div>

        <Link to="/learn">
          Перейти к обучению
        </Link>
      </header>

      {/* Общая статистика */}

      <section aria-labelledby="overview-title">
        <h2 id="overview-title">
          Общая статистика
        </h2>

        <div className="dashboard-metrics">
          <MetricCard
            title="Прочитано статей"
            value={`${articles.completedArticles} / ${articles.totalArticles}`}
            description={formatPercent(
              articles.completionPercent,
            )}
          />

          <MetricCard
            title="Завершено попыток"
            value={quizzes.completedAttempts}
          />

          <MetricCard
            title="Уникальных тестов"
            value={quizzes.attemptedQuizzes}
          />

          <MetricCard
            title="Успешно пройденных тестов"
            value={quizzes.passedQuizzes}
          />
        </div>
      </section>

      <LearningRecommendations userId={userId} />

      {/* Прогресс чтения */}

      <section aria-labelledby="volumes-title">
        <h2 id="volumes-title">
          Прогресс изучения материалов
        </h2>

        {data.volumes.length === 0 ? (
          <p className="muted">
            Опубликованных учебных материалов пока нет.
          </p>
        ) : (
          <div className="dashboard-volumes">
            {data.volumes.map((volume) => (
              <div
                key={volume.id}
                className="dashboard-volume"
              >
                <div className="dashboard-volume-header">
                  <Link to={`/learn/${volume.slug}`}>
                    {volume.title}
                  </Link>

                  <span>
                    {volume.completedArticles} из{" "}
                    {volume.totalArticles}
                  </span>
                </div>

                <progress
                  value={volume.completedArticles}
                  max={Math.max(volume.totalArticles, 1)}
                  aria-label={`Прогресс изучения ${volume.title}`}
                />

                <small>
                  {formatPercent(volume.completionPercent)}
                  {" "}завершено
                </small>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Общие результаты тестирования */}

      <section aria-labelledby="quiz-stats-title">
        <h2 id="quiz-stats-title">
          Результаты тестирования
        </h2>

        <div className="dashboard-metrics">
          <MetricCard
            title="Средний балл всех попыток"
            value={formatPercent(
              quizzes.averageAttemptPercent,
            )}
            description="Учитывает каждое прохождение"
          />

          <MetricCard
            title="Средний лучший результат"
            value={formatPercent(
              quizzes.averageBestPercent,
            )}
            description="Один лучший результат каждого теста"
          />
        </div>

        <p className="muted dashboard-description">
          Повторные прохождения влияют на средний балл
          попыток. В среднем лучшем результате каждый
          уникальный тест учитывается один раз.
        </p>
      </section>

      {/* Статистика по сложности */}

      <section aria-labelledby="difficulty-title">
        <h2 id="difficulty-title">
          Результаты по уровням сложности
        </h2>

        <div className="dashboard-difficulties">
          {data.byDifficulty.map((item) => (
            <article
              key={item.difficulty}
              className="dashboard-difficulty"
            >
              <h3>
                {difficultyLabels[item.difficulty]}
              </h3>

              <strong>
                {formatPercent(item.averageBestPercent)}
              </strong>

              <progress
                value={item.averageBestPercent}
                max={100}
                aria-label={`Средний лучший результат: ${difficultyLabels[item.difficulty]}`}
              />

              <p className="muted">
                Завершено попыток: {item.completedAttempts}
              </p>

              <p className="muted">
                Уникальных тестов: {item.attemptedQuizzes}
              </p>

              <p className="muted">
                Успешно пройдено: {item.passedQuizzes}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Последние завершённые попытки */}

      <section aria-labelledby="recent-title">
        <div className="dashboard-section-header">
          <h2 id="recent-title">
            Последние результаты
          </h2>

          <Link to="/my/quiz-attempts">
            Вся история →
          </Link>
        </div>

        {data.recentAttempts.length === 0 ? (
          <p className="muted">
            Вы пока не завершили ни одного теста.
          </p>
        ) : (
          <div className="dashboard-recent-list">
            {data.recentAttempts.map((attempt) => (
              <Link
                key={attempt.id}
                className="dashboard-recent-item"
                to={`/quiz-attempts/${attempt.id}/result`}
              >
                <div>
                  <strong>{attempt.quizTitle}</strong>

                  <small>
                    {formatDate(attempt.completedAt)}
                  </small>
                </div>

                <div className="dashboard-recent-result">
                  <strong>
                    {formatPercent(attempt.scorePercent)}
                  </strong>

                  <small>
                    {attempt.isPassed
                      ? "Пройден"
                      : "Не пройден"}
                  </small>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
