// import { useMutation, useQueryClient } from "@tanstack/react-query";
// import { reorderNode } from "./reorder";

// interface ReorderResult {
//   reordered: boolean;
//   syncStatus?: "synced" | "pending_sync";
// }

// interface UseAdminReorderOptions {
//   onSuccess?: (data: ReorderResult) => void;
//   onError?: (error: Error) => void;
// }

// export function useAdminReorder(options?: UseAdminReorderOptions) {
//   const client = useQueryClient();

//   return useMutation({
//     mutationFn: reorderNode, // Теперь просто ссылка на функцию
//     onSuccess: async (data) => {
//       await Promise.all([
//         client.invalidateQueries({ queryKey: ["admin", "catalog"] }),
//         client.invalidateQueries({ queryKey: ["admin", "articles"] }),
//         client.invalidateQueries({ queryKey: ["catalog"] }),
//       ]);
//       options?.onSuccess?.(data);
//     },
//     onError: (error) => options?.onError?.(error),
//   });
// }
// TODO: когда-нибудь доделать