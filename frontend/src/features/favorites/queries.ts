import { queryOptions } from "@tanstack/react-query";
import { favoritesApi } from "./api";

export const favoritesKeys = {
  all: ["favorites"] as const,

  list: (userId: string) =>
    ["favorites", userId, "list"] as const,
};

export const favoritesQueries = {
  list: (userId: string) =>
    queryOptions({
      queryKey: favoritesKeys.list(userId),
      queryFn: ({ signal }) =>
        favoritesApi.getAll(signal),
    }),
};
