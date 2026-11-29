
import { queryOptions } from "@tanstack/react-query";
import { recommendationsApi } from "./api";

export const recommendationKeys = {
  all: ["recommendations"] as const,

  list: (userId: string) =>
    ["recommendations", userId, "list"] as const,
};

export const recommendationQueries = {
  list: (userId: string) =>
    queryOptions({
      queryKey: recommendationKeys.list(userId),

      queryFn: ({ signal }) =>
        recommendationsApi.getAll(signal),

      staleTime: 30 * 1000,
    }),
};
