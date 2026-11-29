import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

import { authClient } from "@/shared/auth/client";
import { LoginButton } from "@/shared/auth/components/LoginButton";
import { Link } from "react-router";
import { favoritesKeys } from "@/features/favorites/queries";
import { useQueryClient } from "@tanstack/react-query";
import { progressKeys } from "@/features/progress/queries";
import { quizKeys } from "@/features/quizzes/queries";

import './UserDropMenu.css';
import { recommendationKeys } from "@/features/recommendations/queries";

const menuLinks = [
  { to: "/profile", label: "Профиль" },
  { to: "/my/progress", label: "Статистика" },
  { to: "/favorites", label: "Избранное" },
]

export function UserDropMenu() {
  const queryClient = useQueryClient();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <span className="user-menu-placeholder" role="status">
        <span className="visually-hidden">
          Загрузка..
        </span>
      </span>
    );
  }

  if (!session) {
    return (
      <div className="userMenu-wrapper">
        <LoginButton />
      </div>
    );
  }

  async function handleSignOut() {
    const result = await authClient.signOut();

    if (!result.error) {
      queryClient.removeQueries({
        queryKey: ["progress"],
      });

      queryClient.removeQueries({
        queryKey: favoritesKeys.all,
      });

      queryClient.removeQueries({
        queryKey: progressKeys.all,
      });

      queryClient.removeQueries({
        queryKey: quizKeys.privateRoot,
      });

      queryClient.removeQueries({
        queryKey: recommendationKeys.all,
      });

      queryClient.removeQueries({
        queryKey: ["admin"],
      });
    }
  }

  const { user } = session;

  const initial = user.name?.trim().charAt(0).toUpperCase() || "?";

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="user-menu-trigger"
          aria-label="Открыть меню пользователя"
        >
          {user.image ? (
            <img
              className="user-menu-avatar"
              src={user.image}
              alt=""
              width={40}
              height={40}
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="user-menu-initial" aria-hidden="true">
              {initial}
            </span>
          )}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content className="user-menu-wrapper" align="end">
          <DropdownMenu.Label className="user-menu-label">
            <span className="user-menu-name">{user.name}</span>
            {/* <span className="user-menu-email">{user.email}</span> */}
          </DropdownMenu.Label>
          {/* <DropdownMenu.Item /> */}
          <DropdownMenu.Separator className="user-menu-separator" />

          {menuLinks.map(({ to, label }) => (
            <DropdownMenu.Item key={to} asChild>
              <Link className="user-menu-item" to={to}>
                {label}
              </Link>
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Item>
            <button
              type="button"
              className="user-menu-item user-menu-button"
              onClick={() => {
                handleSignOut();
              }}
            >Выйти
            </button>
          </DropdownMenu.Item>

        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )

};
