
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { authClient } from "@/shared/auth/client";
import { favoritesApi } from "../favorites/api";
import {
  favoritesKeys,
  favoritesQueries,
} from "../favorites/queries";

interface Props {
  quizId: string;
}

export function FavoriteQuizButton({ quizId }: Props) {
  const { data: session, isPending: sessionPending } =
    authClient.useSession();

  const userId = session?.user.id;
  const queryClient = useQueryClient();

  const favoritesQuery = useQuery({
    ...favoritesQueries.list(userId ?? ""),
    enabled: Boolean(userId),
  });

  const isFavorite = Boolean(
    favoritesQuery.data?.quizzes.some(
      (quiz) => quiz.quizId === quizId,
    ),
  );

  const mutation = useMutation({
    mutationFn: async (makeFavorite: boolean): Promise<void> => {
      if (makeFavorite) {
        await favoritesApi.addQuiz(quizId);
      } else {
        await favoritesApi.removeQuiz(quizId);
      }
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: favoritesKeys.all,
      });
    },
  });

  async function handleClick() {
    if (!userId) {
      await authClient.signIn.social({
        provider: "yandex",
        callbackURL: window.location.pathname,
      });
      return;
    }

    mutation.mutate(!isFavorite);
  }

  return (
    <div>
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
        {isFavorite ? "★ В избранном" : "☆ В избранное"}
      </button>

      {(mutation.isError || favoritesQuery.isError) && (
        <p role="alert" className="quiz-error">
          Не удалось обновить избранное.
        </p>
      )}
    </div>
  );
}
