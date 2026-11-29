
import { queryOptions } from "@tanstack/react-query";
import { catalogApi } from "./api";

export const catalogQueries = {
  volumes: () =>
    queryOptions({
      queryKey: ["catalog", "volumes"],
      queryFn: ({ signal }) => catalogApi.getVolumes(signal),
      staleTime: 5 * 60 * 1000,
    }),

  volume: (slug: string) =>
    queryOptions({
      queryKey: ["catalog", "volume", slug],
      queryFn: ({ signal }) => catalogApi.getVolume(slug, signal),
      staleTime: 5 * 60 * 1000,
    }),

  article: (id: string) =>
    queryOptions({
      queryKey: ["catalog", "article", id],
      queryFn: ({ signal }) => catalogApi.getArticle(id, signal),
      staleTime: 5 * 60 * 1000,
    }),
};
