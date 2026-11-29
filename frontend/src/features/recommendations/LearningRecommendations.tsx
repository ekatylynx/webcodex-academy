
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { recommendationQueries } from "./queries";
import type { RecommendationKind } from "./api";

import './LearningRecommendations.css';

interface Props {
  userId: string;
}

const kindLabels: Record<RecommendationKind, string> = {
  review: "Повторение теории",
  practice: "Закрепление знаний",
  advance: "Повышение сложности",
  diagnostic: "Начальная диагностика",
};

const kindIcons: Record<RecommendationKind, string> = {
  review: "↺",
  practice: "✓",
  advance: "↑",
  diagnostic: "?",
};

export function LearningRecommendations({
  userId,
}: Props) {
  const {
    data,
    isPending,
    isError,
    refetch,
  } = useQuery(recommendationQueries.list(userId));

  if (isPending) {
    return (
      <section className="learning-recommendations">
        <h2>Рекомендуем продолжить обучение</h2>
        <p className="muted">Подбираем материалы...</p>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="learning-recommendations">
        <h2>Рекомендуем продолжить обучение</h2>

        <p role="alert">
          Не удалось получить рекомендации.
        </p>

        <button
          type="button"
          onClick={() => void refetch()}
        >
          Повторить запрос
        </button>
      </section>
    );
  }

  return (
    <section className="learning-recommendations">
      <div className="recommendations-header">
        <div>
          <h2>Рекомендуем продолжить обучение</h2>

          <p className="muted">
            Предложения сформированы на основе
            ваших последних результатов тестирования.
          </p>
        </div>
      </div>

      {!data || data.length === 0 ? (
        <div className="recommendations-empty">
          <p>
            Пока нет новых рекомендаций.
          </p>

          <p className="muted">
            Изучайте статьи и проходите тесты,
            чтобы система могла оценивать результаты.
          </p>

          <Link to="/quizzes">
            Перейти к тестам →
          </Link>
        </div>
      ) : (
        <div className="recommendations-grid">
          {data.map((recommendation) => (
            <article
              key={recommendation.id}
              className={`recommendation-card recommendation-${recommendation.kind}`}
            >
              <div className="recommendation-kind">
                <span aria-hidden="true">
                  {kindIcons[recommendation.kind]}
                </span>

                <span>
                  {kindLabels[recommendation.kind]}
                </span>
              </div>

              <h3>{recommendation.title}</h3>

              <p className="muted">
                {recommendation.reason}
              </p>

              <Link
                className="recommendation-link"
                to={recommendation.targetHref}
              >
                {recommendation.actionLabel} →
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
