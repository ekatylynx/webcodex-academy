
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { authClient } from "@/shared/auth/client";
import { favoritesApi } from "../api";
import {
  favoritesKeys,
  favoritesQueries,
} from "../queries";

import { useToast } from "@/shared/ui/toast-notification";

interface Props {
  articleId: string;
}

export function FavoriteArticleButton({
  articleId,
}: Props) {
  const { data: session, isPending: sessionPending } =
    authClient.useSession();

  const queryClient = useQueryClient();
  const { show } = useToast();
  const userId = session?.user.id;

  const favoritesQuery = useQuery({
    ...favoritesQueries.list(userId ?? ""),
    enabled: Boolean(userId),
  });

  const isFavorite = Boolean(
    favoritesQuery.data?.articles.some(
      (article) => article.articleId === articleId,
    ),
  );

  const mutation = useMutation({
  mutationFn: async () => {
    if (isFavorite) {
      await favoritesApi.removeArticle(articleId);
      show({ type: 'success', title: 'Статья удалена из избранного' })
    } else {
      await favoritesApi.addArticle(articleId);
      show({ type: 'success', title: 'Статья добавлена в избранное' })
    }
  },

  onSuccess: async () => {
    await queryClient.invalidateQueries({
      queryKey: favoritesKeys.all,
    });
  },
  onError: () => {
    show({ type: 'success', title: 'Не удалось обновить избранное' })
  }
});

  async function handleClick() {
    if (!userId) {
      await authClient.signIn.social({
        provider: "yandex",
        callbackURL: window.location.pathname,
      });

      return;
    }

    mutation.mutate();
  }

  return (
    <div className="favorite-action">
      <button
        type="button"
        className="favorite-button"
        aria-pressed={isFavorite}
        disabled={
          sessionPending ||
          mutation.isPending ||
          Boolean(userId && favoritesQuery.isPending) ||
          Boolean(userId && favoritesQuery.isError)
        }
        onClick={() => void handleClick()}
      >
        {isFavorite
          ? "★ В избранном"
          : "☆ В избранное"}
      </button>

      {(mutation.isError || favoritesQuery.isError) && (
        <p role="alert" className="favorite-error">
          Не удалось обновить избранное.
        </p>
      )}
    </div>
  );
}
