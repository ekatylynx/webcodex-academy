
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { quizzesQueries } from "./queries";
import { difficultyLabels } from "./types";
import { NoteIcon } from "@/shared/ui/icons/notesIcon";

interface ArticleQuizzesProps {
  articleId: string;
}

export function ArticleQuizzes({
  articleId,
}: ArticleQuizzesProps) {
  const {
    data: quizzes,
    isPending,
    isError,
    refetch,
  } = useQuery(
    quizzesQueries.byArticle(articleId),
  );

  if (isPending) {
    return (
      <section className="article-quizzes">
        <h2>Проверьте свои знания</h2>
        <p className="muted">
          Загружаем тесты по теме...
        </p>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="article-quizzes">
        <h2>Проверьте свои знания</h2>

        <p role="alert">
          Не удалось загрузить тесты.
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

  // Для статьи без связанных тестов
  // вообще не показываем пустой блок.
  if (!quizzes || quizzes.length === 0) {
    return null;
  }

  return (
    <section
      className="article-quizzes"
      aria-labelledby="article-quizzes-title"
    >
      <div className="article-quizzes-header">
        <div>
          <h2 id="article-quizzes-title">
            Проверьте свои знания
          </h2>

          <p className="muted">
            Закрепите изученный материал
            с помощью тестирования.
          </p>
        </div>

        {/* <span className="article-quizzes-count">
          {quizzes.length} тест.
        </span> */}
      </div>

      <div className="quiz-grid">
        {quizzes.map((quiz) => (
          <Link
            key={quiz.id}
            className="quiz-card"
            to={`/quizzes/${quiz.id}`}
          >
            <div className="quiz-card-header">
              <h3>{quiz.title}</h3>
              <span className="quiz-difficulty">
              {difficultyLabels[quiz.difficulty]}
            </span>
            </div>
            

            <p className="muted">
              {quiz.description ??
                "Проверьте знания по теме статьи."}
            </p>

            <span className="quiz-card-link">
              <NoteIcon />
              Перейти к тесту
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
