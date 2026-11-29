import { useState } from "react";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router";

import { authClient } from "@/shared/auth/client";
import { ApiError } from "@/shared/api/client";

import { QuestionCard } from "@/features/quizzes/QuestionCard";
import { quizzesApi } from "@/features/quizzes/api";
import {
  quizKeys,
  quizzesQueries,
} from "@/features/quizzes/queries";

import type { SubmitAttemptBody } from "@/features/quizzes/types";
import { LoginButton } from "@/shared/auth/components/LoginButton";
import { Loader } from "@/shared/ui/loader/Loader";
import { progressKeys } from "@/features/progress/queries";
import { recommendationKeys } from "@/features/recommendations/queries";

export function QuizAttemptPage() {
  const { attemptId } = useParams<{
    attemptId: string;
  }>();

  if (!attemptId) {
    return <p className="page">Некорректный ID попытки.</p>;
  }

  return (
    <QuizAttemptRunner
      key={attemptId}
      attemptId={attemptId}
    />
  );
}

interface RunnerProps {
  attemptId: string;
}

function QuizAttemptRunner({ attemptId }: RunnerProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [currentIndex, setCurrentIndex] = useState(0);

  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, string[]>
  >({});

  const { data: session, isPending: sessionPending } =
    authClient.useSession();

  const userId = session?.user.id;

  const quizQuery = useQuery({
    ...quizzesQueries.attempt(
      userId ?? "",
      attemptId,
    ),
    enabled: Boolean(userId),
  });

  const submitMutation = useMutation({
    mutationFn: (body: SubmitAttemptBody) =>
      quizzesApi.submitAttempt(attemptId, body),

    onSuccess: async () => {
      if (userId) {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: quizKeys.history(userId),
          }),

          queryClient.invalidateQueries({
            queryKey: progressKeys.all,
          }),

          queryClient.invalidateQueries({
            queryKey: recommendationKeys.all,
          }),
        ]);
      }

      void navigate(
        `/quiz-attempts/${attemptId}/result`,
        { replace: true },
      );
    },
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
        <h1>Для прохождения теста необходим вход</h1>
        <LoginButton
          callbackURL={`/quiz-attempts/${attemptId}`}
        />
      </div>
    );
  }

  if (quizQuery.isPending) {
    return <p className="page">Загрузка вопросов...</p>;
  }

  if (quizQuery.isError) {
    const notFound =
      quizQuery.error instanceof ApiError &&
      quizQuery.error.status === 404;

    return (
      <div className="page">
        <p role="alert">
          {notFound
            ? "Активная попытка не найдена или уже завершена."
            : "Не удалось загрузить вопросы."}
        </p>

        <Link to="/my/quiz-attempts">
          Посмотреть мои попытки
        </Link>
      </div>
    );
  }

  const quiz = quizQuery.data;
  const questions = quiz.questions;

  if (questions.length === 0) {
    return <p className="page">В тесте нет вопросов.</p>;
  }

  const currentQuestion = questions[currentIndex];

  if (!currentQuestion) {
    return <p className="page">Вопрос не найден.</p>;
  }

  const answeredCount = questions.filter(
    (question) =>
      (selectedAnswers[question.id]?.length ?? 0) > 0,
  ).length;

  const unansweredCount = questions.length - answeredCount;

  const isFirst = currentIndex === 0;
  const isLast = currentIndex === questions.length - 1;

  function updateAnswer(ids: string[]) {
    setSelectedAnswers((previous) => ({
      ...previous,
      [currentQuestion.id]: ids,
    }));
  }

  function handleSubmit() {
    if (submitMutation.isPending) return;

    const body: SubmitAttemptBody = {
      answers: questions.map((question) => ({
        questionVersionId: question.id,
        optionIds: selectedAnswers[question.id] ?? [],
      })),
    };

    submitMutation.mutate(body);
  }

  return (
    <div className="page quiz-attempt-page">
      <header className="quiz-attempt-header">
        <div>
          <Link to="/quizzes">← Все тесты</Link>
          <h1>{quiz.title}</h1>
          <p className="muted">
            Версия {quiz.versionNumber}
          </p>
        </div>

        <div className="quiz-attempt-counter">
          {answeredCount} из {questions.length} отвечено
        </div>
      </header>

      <progress
        className="quiz-progress"
        value={answeredCount}
        max={questions.length}
        aria-label="Количество вопросов с ответами"
      />

      <div className="quiz-step-list" aria-label="Номера вопросов">
        {questions.map((question, index) => {
          const answered =
            (selectedAnswers[question.id]?.length ?? 0) > 0;

          return (
            <button
              key={question.id}
              type="button"
              aria-current={
                index === currentIndex ? "step" : undefined
              }
              className={
                answered
                  ? "quiz-step quiz-step-answered"
                  : "quiz-step"
              }
              disabled={submitMutation.isPending}
              onClick={() => setCurrentIndex(index)}
              aria-label={`Вопрос ${index + 1}${answered ? ", есть ответ" : ", без ответа"
                }`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>

      <div className="quiz-attempt-form">
        <QuestionCard
          question={currentQuestion}
          index={currentIndex}
          selectedIds={
            selectedAnswers[currentQuestion.id] ?? []
          }
          onChange={updateAnswer}
          disabled={submitMutation.isPending}
        />

        <div className="quiz-attempt-navigation">
          <button
            type="button"
            className="quiz-secondary-button"
            disabled={isFirst || submitMutation.isPending}
            onClick={() =>
              setCurrentIndex((index) => index - 1)
            }
          >
            ← Назад
          </button>

          {!isLast ? (
            <button
              type="button"
              className="quiz-primary-button"
              disabled={submitMutation.isPending}
              onClick={() =>
                setCurrentIndex((index) => index + 1)
              }
            >
              Следующий вопрос →
            </button>
          ) : (
            <button
              type="button"
              className="quiz-primary-button"
              disabled={submitMutation.isPending}
              onClick={handleSubmit}
            >
              {submitMutation.isPending
                ? "Проверяем ответы..."
                : "Завершить тест"}
            </button>
          )}
        </div>

        {isLast && unansweredCount > 0 && (
          <p className="muted" role="status">
            Внимание: пропущено вопросов — {unansweredCount}.
            Они будут оценены в 0 баллов.
          </p>
        )}

        {submitMutation.isError && (
          <p className="quiz-error" role="alert">
            {submitMutation.error instanceof ApiError &&
              submitMutation.error.status === 409
              ? "Эта попытка уже завершена. Откройте результат через историю."
              : "Не удалось отправить ответы. Проверьте соединение и попробуйте снова."}
          </p>
        )}
      </div>
    </div>
  );
}
