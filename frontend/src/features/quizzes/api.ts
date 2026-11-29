
import {
  apiGet,
  apiPost,
} from "../../shared/api/client";

import type {
  QuizSummary,
  QuizDetails,
  CreatedAttempt,
  SubmitAttemptBody,
  SubmittedAttempt,
  AttemptHistoryItem,
  AttemptResult,
} from "./types";

export const quizzesApi = {
  // Публичные запросы

  getQuizzes(signal?: AbortSignal) {
    return apiGet<QuizSummary[]>(
      "/quizzes",
      signal,
    );
  },

  getQuiz(id: string, signal?: AbortSignal) {
    return apiGet<QuizDetails>(
      `/quizzes/${encodeURIComponent(id)}`,
      signal,
    );
  },

  // Защищённые запросы

  startAttempt(quizId: string) {
    return apiPost<CreatedAttempt>(
      `/quizzes/${encodeURIComponent(quizId)}/attempts`,
    );
  },

  getAttemptQuestions(
    attemptId: string,
    signal?: AbortSignal,
  ) {
    return apiGet<QuizDetails>(
      `/attempts/${encodeURIComponent(attemptId)}/questions`,
      signal,
    );
  },

  submitAttempt(
    attemptId: string,
    body: SubmitAttemptBody,
  ) {
    return apiPost<SubmittedAttempt>(
      `/attempts/${encodeURIComponent(attemptId)}/submit`,
      body,
    );
  },

  getResult(attemptId: string, signal?: AbortSignal) {
    return apiGet<AttemptResult>(
      `/attempts/${encodeURIComponent(attemptId)}`,
      signal,
    );
  },

  getHistory(signal?: AbortSignal) {
    return apiGet<AttemptHistoryItem[]>(
      "/me/quiz-attempts",
      signal,
    );
  },

  getByArticle(
    articleId: string,
    signal?: AbortSignal,
  ) {
    return apiGet<QuizSummary[]>(
      `/articles/${encodeURIComponent(articleId)}/quizzes`,
      signal,
    );
  },
};
