
import { queryOptions } from "@tanstack/react-query";
import { quizzesApi } from "./api";

export const quizKeys = {
  list: () => ["quizzes", "list"] as const,

  detail: (quizId: string) =>
    ["quizzes", "detail", quizId] as const,

  privateRoot: ["quiz-attempts"] as const,

  attempt: (userId: string, attemptId: string) =>
    ["quiz-attempts", userId, "questions", attemptId] as const,

  result: (userId: string, attemptId: string) =>
    ["quiz-attempts", userId, "result", attemptId] as const,

  history: (userId: string) =>
    ["quiz-attempts", userId, "history"] as const,

  byArticle: (articleId: string) =>
  ["quizzes", "by-article", articleId] as const,
};

export const quizzesQueries = {
  list: () =>
    queryOptions({
      queryKey: quizKeys.list(),
      queryFn: ({ signal }) =>
        quizzesApi.getQuizzes(signal),
    }),

  detail: (quizId: string) =>
    queryOptions({
      queryKey: quizKeys.detail(quizId),
      queryFn: ({ signal }) =>
        quizzesApi.getQuiz(quizId, signal),
    }),

  attempt: (userId: string, attemptId: string) =>
    queryOptions({
      queryKey: quizKeys.attempt(userId, attemptId),
      queryFn: ({ signal }) =>
        quizzesApi.getAttemptQuestions(attemptId, signal),
      retry: false,
      staleTime: Infinity,
      gcTime: 0,
    }),

  result: (userId: string, attemptId: string) =>
    queryOptions({
      queryKey: quizKeys.result(userId, attemptId),
      queryFn: ({ signal }) =>
        quizzesApi.getResult(attemptId, signal),
      retry: false,
    }),

  history: (userId: string) =>
    queryOptions({
      queryKey: quizKeys.history(userId),
      queryFn: ({ signal }) =>
        quizzesApi.getHistory(signal),
    }),
  
  byArticle: (articleId: string) =>
  queryOptions({
    queryKey: quizKeys.byArticle(articleId),

    queryFn: ({ signal }) =>
      quizzesApi.getByArticle(articleId, signal),

    staleTime: 2 * 60 * 1000,
  }),
};
