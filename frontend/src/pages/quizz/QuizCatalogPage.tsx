
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { quizzesQueries } from "@/features/quizzes/queries";
import {
  difficultyLabels,
  type Difficulty,
} from "@/features/quizzes/types";
import { Loader } from "@/shared/ui/loader/Loader";

type DifficultyFilter = "all" | Difficulty;

export function QuizCatalogPage() {
  const [difficulty, setDifficulty] =
    useState<DifficultyFilter>("all");

  const { data, isPending, isError } = useQuery(
    quizzesQueries.list(),
  );

  if (isPending) {
    return (
    <Loader
      centered
      size="lg"
      label="Загрузка тестов.."
    />
  );
  }

  if (isError) {
    return (
      <p className="page" role="alert">
        Не удалось получить каталог тестов.
      </p>
    );
  }

  const filtered = data.filter(
    (quiz) =>
      difficulty === "all" ||
      quiz.difficulty === difficulty,
  );

  return (
    <div className="page">
      <header className="quiz-page-header">
        <div>
          <h1>Тестирование знаний</h1>
          <p className="muted">
            Проверьте знания и закрепите изученный материал.
          </p>
        </div>

        <Link to="/my/quiz-attempts">
          Мои попытки
        </Link>
      </header>

      <label className="quiz-filter">
        Сложность

        <select
          value={difficulty}
          onChange={(event) => {
            const value = event.currentTarget.value;

            setDifficulty(
              value === "all"
                ? "all"
                : (Number(value) as Difficulty),
            );
          }}
        >
          <option value="all">Все уровни</option>

          {([1, 2, 3] as const).map((level) => (
            <option key={level} value={level}>
              {difficultyLabels[level]}
            </option>
          ))}
        </select>
      </label>

      {filtered.length === 0 ? (
        <p>Тестов для выбранного уровня пока нет.</p>
      ) : (
        <div className="quiz-grid">
          {filtered.map((quiz) => (
            <Link
              key={quiz.id}
              className="quiz-card"
              to={`/quizzes/${quiz.id}`}
            >
              <span className="quiz-difficulty">
                {difficultyLabels[quiz.difficulty]}
              </span>

              <h2>{quiz.title}</h2>

              <p className="muted">
                {quiz.description ??
                  "Проверьте свои знания по теме."}
              </p>

              <span className="quiz-card-link">
                Открыть тест →
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
