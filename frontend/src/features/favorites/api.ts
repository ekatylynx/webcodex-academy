import {
  apiGet,
  apiPut,
  apiDelete,
} from "../../shared/api/client";

export interface FavoriteArticle {
  articleId: string;
  title: string;
  volumeSlug: string;
  addedAt: string;
}

export interface FavoriteQuiz {
  quizId: string;
  title: string;
  difficulty: number;
  addedAt: string;
}

export interface Favorites {
  articles: FavoriteArticle[];
  quizzes: FavoriteQuiz[];
}

export const favoritesApi = {
  getAll(signal?: AbortSignal) {
    return apiGet<Favorites>("/me/favorites", signal);
  },

  addArticle(articleId: string) {
    return apiPut<{ favorited: true }>(
      `/me/favorites/articles/${articleId}`,
    );
  },

  removeArticle(articleId: string) {
    return apiDelete(
      `/me/favorites/articles/${articleId}`,
    );
  },

  addQuiz(quizId: string) {
    return apiPut<{ favorited: true }>(
      `/me/favorites/quizzes/${quizId}`,
    );
  },

  removeQuiz(quizId: string) {
    return apiDelete(
      `/me/favorites/quizzes/${quizId}`,
    );
  },
};
