
import { queryOptions } from "@tanstack/react-query";
import { progressApi } from "./api";

export const progressKeys = {
  all: ["progress"] as const,

  articles: (userId: string) =>
    ["progress", userId, "articles"] as const,

  summary: (userId: string) =>
    ["progress", userId, "summary"] as const,

  dashboard: (userId: string) =>
  ["progress", userId, "dashboard"] as const,
};

export const progressQueries = {
  articles: (userId: string) =>
    queryOptions({
      queryKey: progressKeys.articles(userId),
      queryFn: ({ signal }) =>
        progressApi.getArticles(signal),
    }),

  summary: (userId: string) =>
    queryOptions({
      queryKey: progressKeys.summary(userId),
      queryFn: ({ signal }) =>
        progressApi.getSummary(signal),
    }),
  
  dashboard: (userId: string) =>
    queryOptions({
      queryKey: progressKeys.dashboard(userId),
      queryFn: ({ signal }) =>
        progressApi.getDashboard(signal),
      staleTime: 30 * 1000,
    }),
};
