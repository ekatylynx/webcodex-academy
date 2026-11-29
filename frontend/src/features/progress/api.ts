
import { apiGet, apiPut } from "../../shared/api/client";

export interface ArticleProgress {
  articleId: string;
  status: "in_progress" | "completed";
  completedAt: string | null;
}

export interface ProgressSummary {
  totalArticles: number;
  completedArticles: number;
  completionPercent: number;
}

export interface VolumeProgress {
  id: string;
  slug: string;
  title: string;
  totalArticles: number;
  completedArticles: number;
  completionPercent: number;
}

export interface DifficultyProgress {
  difficulty: 1 | 2 | 3;
  completedAttempts: number;
  attemptedQuizzes: number;
  passedQuizzes: number;
  averageBestPercent: number;
}

export interface RecentQuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  scorePercent: number;
  isPassed: boolean;
  completedAt: string;
}

export interface ProgressDashboard {
  articles: {
    totalArticles: number;
    completedArticles: number;
    completionPercent: number;
  };

  volumes: VolumeProgress[];

  quizzes: {
    completedAttempts: number;
    attemptedQuizzes: number;
    passedQuizzes: number;
    averageAttemptPercent: number;
    averageBestPercent: number;
  };

  byDifficulty: DifficultyProgress[];

  recentAttempts: RecentQuizAttempt[];
}

export const progressApi = {
  getArticles(signal?: AbortSignal) {
    return apiGet<ArticleProgress[]>(
      "/me/articles/progress",
      signal,
    );
  },

  getSummary(signal?: AbortSignal) {
    return apiGet<ProgressSummary>(
      "/me/progress/summary",
      signal,
    );
  },

  completeArticle(articleId: string) {
    return apiPut<ArticleProgress>(
      `/me/articles/${encodeURIComponent(articleId)}/complete`,
    );
  },

  getDashboard(signal?: AbortSignal) {
    return apiGet<ProgressDashboard>(
      "/me/progress/dashboard",
      signal,
    );
  },
};
