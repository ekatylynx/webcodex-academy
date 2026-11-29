
// import { useToast } from "@/shared/ui/toast-notification";
import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

type Direction = "up" | "down";

type ReorderInput =
  | {
      kind: "section" | "chapter";
      id: string;
      direction: Direction;
    }
  | {
      kind: "article";
      id: string;
      direction: Direction;
    };

interface ReorderResult {
  reordered: boolean;
  syncStatus?: "synced" | "pending_sync";
}

interface UseAdminReorderOptions {
  onSuccess?: (data: ReorderResult) => void;
  onError?: (error: Error) => void;
}

export function useAdminReorder(options?: UseAdminReorderOptions) {
  const client = useQueryClient();
  // const { show } = useToast();

  return useMutation({
    mutationFn: async (
      input: ReorderInput,
    ): Promise<ReorderResult> => {
      const isArticle = input.kind === "article";

      const url = isArticle
        ? `/api/admin/articles/${input.id}/move`
        : "/api/admin/catalog/reorder";

      const body = isArticle
        ? { direction: input.direction }
        : input;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json() as Promise<ReorderResult>;
    },

    onSuccess: async (data) => {
      // 1. Инвалидируем кэши
      await Promise.all([ 
        client.invalidateQueries({ queryKey: ["admin", "catalog"] }),
        client.invalidateQueries({ queryKey: ["admin", "articles"] }),
        client.invalidateQueries({ queryKey: ["catalog"] }),
      ]);

      // 2. Вызываем пользовательский коллбэк (если передан)
      options?.onSuccess?.(data);
    },

    onError: (error) => {
      options?.onError?.(error);
    },
  });
}
